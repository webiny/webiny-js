import { WorkflowEditorRepository } from "~/admin/editor/repository/abstractions.js";
import { InspectRoutingUseCase as UseCaseAbstraction } from "./abstractions.js";

class InspectRoutingUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: WorkflowEditorRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.inspectRouting(params);
    }
}

export const InspectRoutingUseCase = UseCaseAbstraction.createImplementation({
    implementation: InspectRoutingUseCaseImpl,
    dependencies: [WorkflowEditorRepository]
});
