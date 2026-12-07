import { UpdateWorkflowSettingsUseCase } from "~/settings/useCases/updateWorkflowSettings/abstractions.js";
import { PublishingOverridesRepository } from "./abstractions.js";

/*
 * The caller's own publishing overrides load once, but the force publish settings page can change
 * them. After a settings save succeeds the next editor refresh loads them again.
 */
class ResetPublishingOverridesOnSettingsSaveDecoratorImpl
    implements UpdateWorkflowSettingsUseCase.Interface
{
    constructor(
        private repository: PublishingOverridesRepository.Interface,
        private decoratee: UpdateWorkflowSettingsUseCase.Interface
    ) {}

    public async execute(
        params: UpdateWorkflowSettingsUseCase.Params
    ): UpdateWorkflowSettingsUseCase.Return {
        const result = await this.decoratee.execute(params);
        if (result.isOk()) {
            this.repository.reset();
        }
        return result;
    }
}

export const ResetPublishingOverridesOnSettingsSaveDecorator =
    UpdateWorkflowSettingsUseCase.createDecorator({
        decorator: ResetPublishingOverridesOnSettingsSaveDecoratorImpl,
        dependencies: [PublishingOverridesRepository]
    });
