import { WorkflowEditorRepository } from "~/admin/editor/repository/abstractions.js";
import { ReviewRepository } from "~/admin/review/repository/abstractions.js";
import { StoreWorkflowUseCase as UseCaseAbstraction } from "./abstractions.js";
import { WorkflowErrorCode } from "~/shared/workflow/errors.js";

class StoreWorkflowUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private repository: WorkflowEditorRepository.Interface,
        private reviewRepository: ReviewRepository.Interface
    ) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const result = await this.repository.storeWorkflow(params);
        if (result.isOk() || result.error.is(WorkflowErrorCode.NotFound)) {
            this.reviewRepository.invalidateWorkflows(params.app);
        }
        return result;
    }
}

export const StoreWorkflowUseCase = UseCaseAbstraction.createImplementation({
    implementation: StoreWorkflowUseCaseImpl,
    dependencies: [WorkflowEditorRepository, ReviewRepository]
});
