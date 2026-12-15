import { NavigationSettingsField } from "@webiny/navigation-menus/api/contracts/index.js";
import { UrlTemplate } from "@webiny/navigation-menus/api/contracts/index.js";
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

const MODEL_ID_SEGMENT = 2;

class ModelEntryUrlTemplateSettingsFieldImpl implements NavigationSettingsField.Interface {
    public readonly key = "cms.models.*.entryUrlTemplate";
    public readonly label = "Entry URL";
    public readonly group = "CMS URL patterns";
    public readonly schema = CmsUrlTemplateSchema.schema;

    public constructor(
        private readonly listNavigationModels: ListNavigationModelsUseCase.Interface,
        private readonly getNavigationModel: GetNavigationModelUseCase.Interface,
        private readonly getPreviewCmsEntry: GetPreviewCmsEntryUseCase.Interface
    ) {}

    public async placeholders({
        key
    }: NavigationSettingsField.PlaceholdersInput): Promise<NavigationSettingsField.Placeholder[]> {
        const modelId = key.split(".")[MODEL_ID_SEGMENT];
        const modelResult = await this.getNavigationModel.execute(modelId);
        if (modelResult.isFail()) {
            throw modelResult.error;
        }
        const model = modelResult.value;
        return CmsUrlTemplateKeys.entry(model);
    }

    public async preview({
        key,
        value,
        context
    }: NavigationSettingsField.PreviewInput): Promise<NavigationSettingsField.Preview> {
        const modelId = key.split(".")[MODEL_ID_SEGMENT];
        const modelResult = await this.getNavigationModel.execute(modelId);
        if (modelResult.isFail()) {
            throw modelResult.error;
        }
        const model = modelResult.value;

        const validation = UrlTemplate.validate(value, {
            keys: CmsUrlTemplateKeys.entry(model),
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
            return CmsUrlTemplateIssues.collect(index, input.value, {
                keys: CmsUrlTemplateKeys.entry(model),
                requireUniqueKey: true
            });
        });
    }
}

export const ModelEntryUrlTemplateSettingsField = NavigationSettingsField.createImplementation({
    implementation: ModelEntryUrlTemplateSettingsFieldImpl,
    dependencies: [
        ListNavigationModelsUseCase,
        GetNavigationModelUseCase,
        GetPreviewCmsEntryUseCase
    ]
});
