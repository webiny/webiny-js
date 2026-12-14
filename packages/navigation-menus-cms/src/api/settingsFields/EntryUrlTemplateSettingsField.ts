import { NavigationSettingsField } from "@webiny/navigation-menus/api/contracts/index.js";
import { validateUrlTemplate } from "@webiny/navigation-menus/api/contracts/index.js";
import type { UrlTemplateValidationOptions } from "@webiny/navigation-menus/api/contracts/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { cmsUrlTemplateIssues } from "~/api/domain/cmsUrlTemplateIssues.js";
import { cmsUrlTemplateSchema } from "~/api/domain/cmsUrlTemplateSchema.js";
import { cmsEntryUrlTemplateKeys } from "~/api/domain/cmsUrlTemplateKeys.js";
import { cmsGenericEntryUrlTemplateKeys } from "~/api/domain/cmsUrlTemplateKeys.js";
import { cmsEntryUrlTemplateValues } from "~/api/domain/cmsUrlTemplateValues.js";
import { CMS_MODEL_NOT_FOUND } from "~/api/domain/cmsErrorCodes.js";
import { CmsNavigationModelNotFoundError } from "~/api/domain/errors.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";
import { readContextString } from "~/api/domain/readContextString.js";
import { renderCmsUrlTemplatePreview } from "~/api/domain/renderCmsUrlTemplatePreview.js";
import { GetPreviewCmsEntryUseCase } from "~/api/features/GetPreviewCmsEntry/abstractions.js";
import { ListNavigationModelsUseCase } from "~/api/features/ListNavigationModels/abstractions.js";

class EntryUrlTemplateSettingsFieldImpl implements NavigationSettingsField.Interface {
    public readonly key = "cms.entryUrlTemplate";
    public readonly label = "Default entry URL";
    public readonly group = "CMS URL patterns";
    public readonly schema = cmsUrlTemplateSchema;

    public constructor(
        private readonly listNavigationModels: ListNavigationModelsUseCase.Interface,
        private readonly getModel: GetModelUseCase.Interface,
        private readonly getPreviewCmsEntry: GetPreviewCmsEntryUseCase.Interface
    ) {}

    public async placeholders({
        context
    }: NavigationSettingsField.PlaceholdersInput): Promise<NavigationSettingsField.Placeholder[]> {
        const modelId = readContextString(context, "modelId");
        if (!modelId) {
            return cmsGenericEntryUrlTemplateKeys();
        }
        const modelResult = await this.getModel.execute(modelId);
        if (modelResult.isFail()) {
            if (modelResult.error.code === CMS_MODEL_NOT_FOUND) {
                throw new CmsNavigationModelNotFoundError(modelId);
            }
            throw modelResult.error;
        }
        if (!isNavigationModel(modelResult.value)) {
            throw new CmsNavigationModelNotFoundError(modelId);
        }
        const model = modelResult.value;
        return cmsEntryUrlTemplateKeys(model);
    }

    public async preview({
        value,
        context
    }: NavigationSettingsField.PreviewInput): Promise<NavigationSettingsField.Preview> {
        const modelId = readContextString(context, "modelId");
        let model: CmsModel | undefined;
        if (modelId) {
            const modelResult = await this.getModel.execute(modelId);
            if (modelResult.isFail()) {
                if (modelResult.error.code === CMS_MODEL_NOT_FOUND) {
                    throw new CmsNavigationModelNotFoundError(modelId);
                }
                throw modelResult.error;
            }
            if (!isNavigationModel(modelResult.value)) {
                throw new CmsNavigationModelNotFoundError(modelId);
            }
            model = modelResult.value;
        }

        let options: UrlTemplateValidationOptions;
        if (model) {
            options = { keys: cmsEntryUrlTemplateKeys(model), requireUniqueKey: true };
        } else {
            options = {
                keys: cmsGenericEntryUrlTemplateKeys(),
                allowUnknownKeys: true,
                requireUniqueKey: true
            };
        }
        const validation = validateUrlTemplate(value, options);
        if (validation.errors.length > 0) {
            return {
                reason: "invalidTemplate",
                errors: validation.errors,
                warnings: validation.warnings
            };
        }
        if (!model) {
            return {
                reason: "missingValue",
                placeholder: "modelId",
                errors: [],
                warnings: validation.warnings
            };
        }

        const entryResult = await this.getPreviewCmsEntry.execute({
            model,
            entryId: readContextString(context, "entryId")
        });
        if (entryResult.isFail()) {
            throw entryResult.error;
        }
        if (!entryResult.value) {
            return { reason: "noEntry", errors: [], warnings: validation.warnings };
        }

        const language = readContextString(context, "language");
        const values = cmsEntryUrlTemplateValues(model, entryResult.value, language);
        return renderCmsUrlTemplatePreview(value, values, validation.warnings);
    }

    public async validate(
        inputs: NavigationSettingsField.ValidateInput[]
    ): Promise<NavigationSettingsField.Issue[]> {
        let models: CmsModel[] = [];
        if (inputs.some(input => input.node)) {
            const result = await this.listNavigationModels.execute();
            if (result.isFail()) {
                throw result.error;
            }
            models = result.value;
        }

        return inputs.flatMap((input, index) => {
            const modelId = input.node?.data.modelId;
            if (typeof input.value !== "string") {
                return [];
            }
            let model: CmsModel | undefined;
            if (typeof modelId === "string") {
                model = models.find(item => item.modelId === modelId);
            }
            const template = input.value;
            if (model) {
                return cmsUrlTemplateIssues(index, template, {
                    keys: cmsEntryUrlTemplateKeys(model),
                    requireUniqueKey: true
                });
            }
            return cmsUrlTemplateIssues(index, template, {
                keys: cmsGenericEntryUrlTemplateKeys(),
                allowUnknownKeys: true,
                requireUniqueKey: true
            });
        });
    }
}

export const EntryUrlTemplateSettingsField = NavigationSettingsField.createImplementation({
    implementation: EntryUrlTemplateSettingsFieldImpl,
    dependencies: [ListNavigationModelsUseCase, GetModelUseCase, GetPreviewCmsEntryUseCase]
});
