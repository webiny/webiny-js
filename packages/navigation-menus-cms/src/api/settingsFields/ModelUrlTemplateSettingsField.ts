import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { NavigationSettingsField } from "@webiny/navigation-menus/api/contracts/index.js";
import { UrlTemplate } from "@webiny/navigation-menus/api/contracts/index.js";
import { CmsUrlTemplateIssues } from "~/api/domain/CmsUrlTemplateIssues.js";
import { CmsUrlTemplateSchema } from "~/api/domain/CmsUrlTemplateSchema.js";
import { CmsUrlTemplateValues } from "~/api/domain/CmsUrlTemplateValues.js";
import { ContextString } from "~/api/domain/ContextString.js";
import { CmsUrlTemplatePreview } from "~/api/domain/CmsUrlTemplatePreview.js";
import { CmsUrlTemplateKeys } from "~/api/domain/CmsUrlTemplateKeys.js";
import { GetNavigationModelUseCase } from "~/api/features/GetNavigationModel/abstractions/index.js";

class ModelUrlTemplateSettingsFieldImpl implements NavigationSettingsField.Interface {
    public readonly key = "cms.modelUrlTemplate";
    public readonly label = "Default model URL";
    public readonly group = "CMS URL patterns";
    public readonly schema = CmsUrlTemplateSchema.schema;

    public constructor(private readonly getNavigationModel: GetNavigationModelUseCase.Interface) {}

    public async placeholders({
        context
    }: NavigationSettingsField.PlaceholdersInput): Promise<NavigationSettingsField.Placeholder[]> {
        const modelId = ContextString.read(context, "modelId");
        if (modelId) {
            const modelResult = await this.getNavigationModel.execute(modelId);
            if (modelResult.isFail()) {
                throw modelResult.error;
            }
        }
        return CmsUrlTemplateKeys.MODEL;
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

        const validation = UrlTemplate.validate(value, { keys: CmsUrlTemplateKeys.MODEL });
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

        const language = ContextString.read(context, "language");
        const values = CmsUrlTemplateValues.forModel(model.modelId, language);
        return CmsUrlTemplatePreview.render(value, values, validation.warnings);
    }

    public async validate(
        inputs: NavigationSettingsField.ValidateInput[]
    ): Promise<NavigationSettingsField.Issue[]> {
        return inputs.flatMap((input, index) => {
            if (typeof input.value !== "string") {
                return [];
            }
            return CmsUrlTemplateIssues.collect(index, input.value, {
                keys: CmsUrlTemplateKeys.MODEL
            });
        });
    }
}

export const ModelUrlTemplateSettingsField = NavigationSettingsField.createImplementation({
    implementation: ModelUrlTemplateSettingsFieldImpl,
    dependencies: [GetNavigationModelUseCase]
});
