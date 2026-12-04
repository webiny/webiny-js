import { NavigationSettingsField } from "@webiny/api-core/features/navigationMenus/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { cmsUrlTemplateIssues } from "~/api/domain/cmsUrlTemplateIssues.js";
import { cmsUrlTemplateSchema } from "~/api/domain/cmsUrlTemplateSchema.js";
import { CMS_MODEL_URL_TEMPLATE_KEYS } from "~/api/domain/cmsUrlTemplateKeys.js";
import { ListNavigationModelsUseCase } from "~/api/features/ListNavigationModels/abstractions.js";

const MODEL_ID_SEGMENT = 2;

class ModelModelUrlTemplateSettingsFieldImpl implements NavigationSettingsField.Interface {
    public readonly key = "cms.models.*.modelUrlTemplate";
    public readonly label = "Model URL template";
    public readonly group = "Headless CMS";
    public readonly schema = cmsUrlTemplateSchema;

    public constructor(
        private readonly listNavigationModels: ListNavigationModelsUseCase.Interface
    ) {}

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
            return cmsUrlTemplateIssues(index, input.value as string, {
                keys: CMS_MODEL_URL_TEMPLATE_KEYS
            });
        });
    }
}

export const ModelModelUrlTemplateSettingsField = NavigationSettingsField.createImplementation({
    implementation: ModelModelUrlTemplateSettingsFieldImpl,
    dependencies: [ListNavigationModelsUseCase]
});
