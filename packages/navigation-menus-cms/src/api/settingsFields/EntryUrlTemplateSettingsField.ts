import { NavigationSettingsField } from "@webiny/navigation-menus/api/contracts/index.js";
import { UrlTemplate } from "@webiny/navigation-menus/api/contracts/index.js";
import type { UrlTemplateValidationOptions } from "@webiny/navigation-menus/api/contracts/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { CmsUrlTemplateIssues } from "~/api/domain/CmsUrlTemplateIssues.js";
import { CmsUrlTemplateSchema } from "~/api/domain/CmsUrlTemplateSchema.js";
import { CmsUrlTemplateKeys } from "~/api/domain/CmsUrlTemplateKeys.js";
import { CmsUrlTemplateValues } from "~/api/domain/CmsUrlTemplateValues.js";
import { ContextString } from "~/api/domain/ContextString.js";
import { CmsUrlTemplatePreview } from "~/api/domain/CmsUrlTemplatePreview.js";
import { GetNavigationModelUseCase } from "~/api/features/GetNavigationModel/abstractions/index.js";
import { GetPreviewCmsEntryUseCase } from "~/api/features/GetPreviewCmsEntry/abstractions/index.js";
import { ListNavigationModelsUseCase } from "~/api/features/ListNavigationModels/abstractions/index.js";

class EntryUrlTemplateSettingsFieldImpl implements NavigationSettingsField.Interface {
    public readonly key = "cms.entryUrlTemplate";
    public readonly label = "Default entry URL";
    public readonly group = "CMS URL patterns";
    public readonly schema = CmsUrlTemplateSchema.schema;

    public constructor(
        private readonly listNavigationModels: ListNavigationModelsUseCase.Interface,
        private readonly getNavigationModel: GetNavigationModelUseCase.Interface,
        private readonly getPreviewCmsEntry: GetPreviewCmsEntryUseCase.Interface
    ) {}

    public async placeholders({
        context
    }: NavigationSettingsField.PlaceholdersInput): Promise<NavigationSettingsField.Placeholder[]> {
        const modelId = ContextString.read(context, "modelId");
        if (!modelId) {
            return CmsUrlTemplateKeys.genericEntry();
        }
        const modelResult = await this.getNavigationModel.execute(modelId);
        if (modelResult.isFail()) {
            throw modelResult.error;
        }
        const model = modelResult.value;
        return CmsUrlTemplateKeys.entry(model);
    }

    public async preview({
        value,
        context
    }: NavigationSettingsField.PreviewInput): Promise<NavigationSettingsField.Preview> {
        const modelId = ContextString.read(context, "modelId");
        let model: CmsModel | undefined;
        if (modelId) {
            const modelResult = await this.getNavigationModel.execute(modelId);
            if (modelResult.isFail()) {
                throw modelResult.error;
            }
            model = modelResult.value;
        }

        let options: UrlTemplateValidationOptions;
        if (model) {
            options = { keys: CmsUrlTemplateKeys.entry(model), requireUniqueKey: true };
        } else {
            options = {
                keys: CmsUrlTemplateKeys.genericEntry(),
                allowUnknownKeys: true,
                requireUniqueKey: true
            };
        }
        const validation = UrlTemplate.validate(value, options);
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
            entryId: ContextString.read(context, "entryId")
        });
        if (entryResult.isFail()) {
            throw entryResult.error;
        }
        if (!entryResult.value) {
            return { reason: "noEntry", errors: [], warnings: validation.warnings };
        }

        const language = ContextString.read(context, "language");
        const values = CmsUrlTemplateValues.forEntry(model, entryResult.value, language);
        return CmsUrlTemplatePreview.render(value, values, validation.warnings);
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
                return CmsUrlTemplateIssues.collect(index, template, {
                    keys: CmsUrlTemplateKeys.entry(model),
                    requireUniqueKey: true
                });
            }
            return CmsUrlTemplateIssues.collect(index, template, {
                keys: CmsUrlTemplateKeys.genericEntry(),
                allowUnknownKeys: true,
                requireUniqueKey: true
            });
        });
    }
}

export const EntryUrlTemplateSettingsField = NavigationSettingsField.createImplementation({
    implementation: EntryUrlTemplateSettingsFieldImpl,
    dependencies: [
        ListNavigationModelsUseCase,
        GetNavigationModelUseCase,
        GetPreviewCmsEntryUseCase
    ]
});
