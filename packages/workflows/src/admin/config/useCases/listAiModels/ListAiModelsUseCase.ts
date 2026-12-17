import { WorkflowConfigRepository } from "~/admin/config/repository/abstractions.js";
import { ListAiModelsUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListAiModelsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: WorkflowConfigRepository.Interface) {}

    public execute(): UseCaseAbstraction.Return {
        return this.repository.listAiModels();
    }
}

export const ListAiModelsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListAiModelsUseCaseImpl,
    dependencies: [WorkflowConfigRepository]
});
