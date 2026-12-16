import { WorkflowEditorRepository } from "~/admin/editor/repository/abstractions.js";
import { GetWorkflowUseCase as UseCaseAbstraction } from "./abstractions.js";

class GetWorkflowUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: WorkflowEditorRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.getWorkflow(params);
    }
}

export const GetWorkflowUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetWorkflowUseCaseImpl,
    dependencies: [WorkflowEditorRepository]
});
