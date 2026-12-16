import { WorkflowSettingsRepository } from "~/admin/settings/repository/abstractions.js";
import { UpdateWorkflowSettingsUseCase as UseCaseAbstraction } from "./abstractions.js";

class UpdateWorkflowSettingsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: WorkflowSettingsRepository.Interface) {}

    public execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.updateSettings(params);
    }
}

export const UpdateWorkflowSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateWorkflowSettingsUseCaseImpl,
    dependencies: [WorkflowSettingsRepository]
});
