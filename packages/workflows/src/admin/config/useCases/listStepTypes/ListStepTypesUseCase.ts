import { WorkflowConfigRepository } from "~/admin/config/repository/abstractions.js";
import { ListStepTypesUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListStepTypesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: WorkflowConfigRepository.Interface) {}

    public execute(): UseCaseAbstraction.Return {
        return this.repository.listStepTypes();
    }
}

export const ListStepTypesUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListStepTypesUseCaseImpl,
    dependencies: [WorkflowConfigRepository]
});
