import { WorkflowEditorRepository } from "~/admin/editor/repository/abstractions.js";
import { ReviewRepository } from "~/admin/review/repository/abstractions.js";
import { StoreWorkflowUseCase as UseCaseAbstraction } from "./abstractions.js";
import { WorkflowErrorCode } from "~/shared/workflow/errors.js";

/*
 * Stores the workflow and clears the app's cached workflow list in `ReviewRepository` (R350): the
 * review UI must see the new bindings. A failure that says the workflow is gone clears it as well,
 * because the workflow is gone on the server; any other failure leaves the cache.
 */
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
