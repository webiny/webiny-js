import { NavigationSettingsField } from "@webiny/navigation-menus/api/contracts/index.js";
import { validateUrlTemplate } from "@webiny/navigation-menus/api/contracts/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { cmsUrlTemplateIssues } from "~/api/domain/cmsUrlTemplateIssues.js";
import { cmsUrlTemplateSchema } from "~/api/domain/cmsUrlTemplateSchema.js";
import { cmsEntryUrlTemplateKeys } from "~/api/domain/cmsUrlTemplateKeys.js";
import { cmsEntryUrlTemplateValues } from "~/api/domain/cmsUrlTemplateValues.js";
import { CMS_MODEL_NOT_FOUND } from "~/api/domain/cmsErrorCodes.js";
import { CmsNavigationModelNotFoundError } from "~/api/domain/errors.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";
import { readContextString } from "~/api/domain/readContextString.js";
import { renderCmsUrlTemplatePreview } from "~/api/domain/renderCmsUrlTemplatePreview.js";
import { GetPreviewCmsEntryUseCase } from "~/api/features/GetPreviewCmsEntry/abstractions.js";
import { ListNavigationModelsUseCase } from "~/api/features/ListNavigationModels/abstractions.js";

const MODEL_ID_SEGMENT = 2;

class ModelEntryUrlTemplateSettingsFieldImpl implements NavigationSettingsField.Interface {
    public readonly key = "cms.models.*.entryUrlTemplate";
    public readonly label = "Entry URL";
    public readonly group = "CMS URL patterns";
    public readonly schema = cmsUrlTemplateSchema;

    public constructor(
        private readonly listNavigationModels: ListNavigationModelsUseCase.Interface,
        private readonly getModel: GetModelUseCase.Interface,
        private readonly getPreviewCmsEntry: GetPreviewCmsEntryUseCase.Interface
    ) {}

    public async placeholders({
        key
    }: NavigationSettingsField.PlaceholdersInput): Promise<NavigationSettingsField.Placeholder[]> {
        const modelId = key.split(".")[MODEL_ID_SEGMENT];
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
        key,
        value,
        context
    }: NavigationSettingsField.PreviewInput): Promise<NavigationSettingsField.Preview> {
        const modelId = key.split(".")[MODEL_ID_SEGMENT];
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

        const validation = validateUrlTemplate(value, {
            keys: cmsEntryUrlTemplateKeys(model),
            requireUniqueKey: true
        });
        if (validation.errors.length > 0) {
            return {
                reason: "invalidTemplate",
                errors: validation.errors,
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
        const result = await this.listNavigationModels.execute();
        if (result.isFail()) {
            throw result.error;
        }
        const models: CmsModel[] = result.value;

        return inputs.flatMap((input, index) => {
            const modelId = input.key.split(".")[MODEL_ID_SEGMENT];
            const model = models.find(item => item.modelId === modelId);
            if (!model) {
                return [
                    {
                        index,
                        severity: "error" as const,
                        code: "invalidModel",
                        message: `Model "${modelId}" cannot be linked from menus.`
                    }
                ];
            }
            if (typeof input.value !== "string") {
                return [];
            }
            return cmsUrlTemplateIssues(index, input.value, {
                keys: cmsEntryUrlTemplateKeys(model),
                requireUniqueKey: true
            });
        });
    }
}

export const ModelEntryUrlTemplateSettingsField = NavigationSettingsField.createImplementation({
    implementation: ModelEntryUrlTemplateSettingsFieldImpl,
    dependencies: [ListNavigationModelsUseCase, GetModelUseCase, GetPreviewCmsEntryUseCase]
});
