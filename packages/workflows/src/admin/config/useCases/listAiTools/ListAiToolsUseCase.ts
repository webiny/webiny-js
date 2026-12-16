import { WorkflowConfigRepository } from "~/admin/config/repository/abstractions.js";
import { ListAiToolsUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListAiToolsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: WorkflowConfigRepository.Interface) {}

    public execute(): UseCaseAbstraction.Return {
        return this.repository.listAiTools();
    }
}

export const ListAiToolsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListAiToolsUseCaseImpl,
    dependencies: [WorkflowConfigRepository]
});
