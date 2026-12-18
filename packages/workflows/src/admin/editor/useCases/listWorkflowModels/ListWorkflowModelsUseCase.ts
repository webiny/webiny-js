import { WorkflowEditorRepository } from "~/admin/editor/repository/abstractions.js";
import { ListWorkflowModelsUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListWorkflowModelsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: WorkflowEditorRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.listModels(params);
    }
}

export const ListWorkflowModelsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListWorkflowModelsUseCaseImpl,
    dependencies: [WorkflowEditorRepository]
});
