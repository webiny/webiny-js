import { WorkflowConfigRepository } from "~/admin/config/repository/abstractions.js";
import { ListWorkflowUsersUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListWorkflowUsersUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: WorkflowConfigRepository.Interface) {}

    public execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.listUsers(params);
    }
}

export const ListWorkflowUsersUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListWorkflowUsersUseCaseImpl,
    dependencies: [WorkflowConfigRepository]
});
