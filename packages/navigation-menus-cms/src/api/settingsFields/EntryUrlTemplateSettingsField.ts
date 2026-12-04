import { NavigationSettingsField } from "@webiny/api-core/features/navigationMenus/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import { cmsUrlTemplateIssues } from "~/api/domain/cmsUrlTemplateIssues.js";
import { cmsUrlTemplateSchema } from "~/api/domain/cmsUrlTemplateSchema.js";
import {
    cmsEntryUrlTemplateKeys,
    cmsGenericEntryUrlTemplateKeys
} from "~/api/domain/cmsUrlTemplateKeys.js";
import { ListNavigationModelsUseCase } from "~/api/features/ListNavigationModels/abstractions.js";

class EntryUrlTemplateSettingsFieldImpl implements NavigationSettingsField.Interface {
    public readonly key = "cms.entryUrlTemplate";
    public readonly label = "Default entry URL template";
    public readonly group = "Headless CMS";
    public readonly schema = cmsUrlTemplateSchema;

    public constructor(
        private readonly listNavigationModels: ListNavigationModelsUseCase.Interface
    ) {}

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
            const model =
                typeof modelId === "string"
                    ? models.find(item => item.modelId === modelId)
                    : undefined;
            const template = input.value as string;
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
    dependencies: [ListNavigationModelsUseCase]
});
