import type { GetSettingsParams } from "~/admin/settings/domain/GetSettingsParams.js";
import { WorkflowSettingsRepository } from "~/admin/settings/repository/abstractions.js";
import { GetWorkflowSettingsUseCase as UseCaseAbstraction } from "./abstractions.js";

class GetWorkflowSettingsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: WorkflowSettingsRepository.Interface) {}

    public execute(): UseCaseAbstraction.Return {
        const params: GetSettingsParams = { includeExpired: true };
        return this.repository.getSettings(params);
    }
}

export const GetWorkflowSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetWorkflowSettingsUseCaseImpl,
    dependencies: [WorkflowSettingsRepository]
});
