import { WorkflowConfigRepository } from "~/admin/config/repository/abstractions.js";
import { ListWorkflowTeamsUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListWorkflowTeamsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: WorkflowConfigRepository.Interface) {}

    public execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.listTeams(params);
    }
}

export const ListWorkflowTeamsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListWorkflowTeamsUseCaseImpl,
    dependencies: [WorkflowConfigRepository]
});
