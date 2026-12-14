import { WorkflowEditorRepository } from "~/admin/editor/repository/abstractions.js";
import { ReviewRepository } from "~/admin/review/repository/abstractions.js";
import { DeleteWorkflowUseCase as UseCaseAbstraction } from "./abstractions.js";
import { WorkflowErrorCode } from "~/shared/workflow/errors.js";

/*
 * Deletes the workflow and clears the app's cached workflow list in `ReviewRepository` (R350),
 * also when the workflow was already gone; any other failure (a blocked delete, a failure of the
 * gateway) leaves the cache.
 */
class DeleteWorkflowUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private repository: WorkflowEditorRepository.Interface,
        private reviewRepository: ReviewRepository.Interface
    ) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const result = await this.repository.deleteWorkflow(params);
        if (result.isOk() || result.error.is(WorkflowErrorCode.NotFound)) {
            this.reviewRepository.invalidateWorkflows(params.app);
        }
        return result;
    }
}

export const DeleteWorkflowUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteWorkflowUseCaseImpl,
    dependencies: [WorkflowEditorRepository, ReviewRepository]
});
