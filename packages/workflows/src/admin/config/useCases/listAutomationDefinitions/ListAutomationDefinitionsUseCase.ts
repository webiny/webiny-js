import { WorkflowConfigRepository } from "~/admin/config/repository/abstractions.js";
import { ListAutomationDefinitionsUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListAutomationDefinitionsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: WorkflowConfigRepository.Interface) {}

    public execute(): UseCaseAbstraction.Return {
        return this.repository.listAutomationDefinitions();
    }
}

export const ListAutomationDefinitionsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListAutomationDefinitionsUseCaseImpl,
    dependencies: [WorkflowConfigRepository]
});
