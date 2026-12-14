import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { NavigationSettingsField } from "@webiny/navigation-menus/api/contracts/index.js";
import { validateUrlTemplate } from "@webiny/navigation-menus/api/contracts/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { cmsUrlTemplateIssues } from "~/api/domain/cmsUrlTemplateIssues.js";
import { cmsUrlTemplateSchema } from "~/api/domain/cmsUrlTemplateSchema.js";
import { cmsModelUrlTemplateValues } from "~/api/domain/cmsUrlTemplateValues.js";
import { CMS_MODEL_NOT_FOUND } from "~/api/domain/cmsErrorCodes.js";
import { CmsNavigationModelNotFoundError } from "~/api/domain/errors.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";
import { readContextString } from "~/api/domain/readContextString.js";
import { renderCmsUrlTemplatePreview } from "~/api/domain/renderCmsUrlTemplatePreview.js";
import { CMS_MODEL_URL_TEMPLATE_KEYS } from "~/api/domain/cmsUrlTemplateKeys.js";

class ModelUrlTemplateSettingsFieldImpl implements NavigationSettingsField.Interface {
    public readonly key = "cms.modelUrlTemplate";
    public readonly label = "Default model URL";
    public readonly group = "CMS URL patterns";
    public readonly schema = cmsUrlTemplateSchema;

    public constructor(private readonly getModel: GetModelUseCase.Interface) {}

    public async placeholders({
        context
    }: NavigationSettingsField.PlaceholdersInput): Promise<NavigationSettingsField.Placeholder[]> {
        const modelId = readContextString(context, "modelId");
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
        }
        return CMS_MODEL_URL_TEMPLATE_KEYS;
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

        const validation = validateUrlTemplate(value, { keys: CMS_MODEL_URL_TEMPLATE_KEYS });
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

        const language = readContextString(context, "language");
        const values = cmsModelUrlTemplateValues(model.modelId, language);
        return renderCmsUrlTemplatePreview(value, values, validation.warnings);
    }

    public async validate(
        inputs: NavigationSettingsField.ValidateInput[]
    ): Promise<NavigationSettingsField.Issue[]> {
        return inputs.flatMap((input, index) => {
            if (typeof input.value !== "string") {
                return [];
            }
            return cmsUrlTemplateIssues(index, input.value, {
                keys: CMS_MODEL_URL_TEMPLATE_KEYS
            });
        });
    }
}

export const ModelUrlTemplateSettingsField = NavigationSettingsField.createImplementation({
    implementation: ModelUrlTemplateSettingsFieldImpl,
    dependencies: [GetModelUseCase]
});
