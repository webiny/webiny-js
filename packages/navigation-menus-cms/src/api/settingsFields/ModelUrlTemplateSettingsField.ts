import { NavigationSettingsField } from "@webiny/api-core/features/navigationMenus/index.js";
import { cmsUrlTemplateIssues } from "~/api/domain/cmsUrlTemplateIssues.js";
import { cmsUrlTemplateSchema } from "~/api/domain/cmsUrlTemplateSchema.js";
import { CMS_MODEL_URL_TEMPLATE_KEYS } from "~/api/domain/cmsUrlTemplateKeys.js";

class ModelUrlTemplateSettingsFieldImpl implements NavigationSettingsField.Interface {
    public readonly key = "cms.modelUrlTemplate";
    public readonly label = "Default model URL template";
    public readonly group = "Headless CMS";
    public readonly schema = cmsUrlTemplateSchema;

    public async validate(
        inputs: NavigationSettingsField.ValidateInput[]
    ): Promise<NavigationSettingsField.Issue[]> {
        return inputs.flatMap((input, index) =>
            cmsUrlTemplateIssues(index, input.value as string, {
                keys: CMS_MODEL_URL_TEMPLATE_KEYS
            })
        );
    }
}

export const ModelUrlTemplateSettingsField = NavigationSettingsField.createImplementation({
    implementation: ModelUrlTemplateSettingsFieldImpl,
    dependencies: []
});
