import { WorkflowRepository } from "~/api/domain/workflow/abstractions/WorkflowRepository.js";
import { GetBoundWorkflowUseCase as UseCase } from "./abstractions.js";

class GetBoundWorkflowUseCaseImpl implements UseCase.Interface {
    constructor(private repository: WorkflowRepository.Interface) {}

    async execute(input: UseCase.Input): UseCase.Return {
        return this.repository.getBound(input.model);
    }
}

export const GetBoundWorkflowUseCase = UseCase.createImplementation({
    implementation: GetBoundWorkflowUseCaseImpl,
    dependencies: [WorkflowRepository]
});
