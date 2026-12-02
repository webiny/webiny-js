import { WebinyError } from "@webiny/error";
import { PageBeforePublishEventHandler } from "@webiny/api-website-builder/features/pages/PublishPage/index.js";
import { WB_PAGE_APP } from "~/utils/appName.js";
import { GetTargetWorkflowStateUseCase } from "@webiny/api-workflows/features/workflowState/GetTargetWorkflowState/index.js";
import { HasWorkflowUseCase } from "@webiny/api-workflows/features/internal/HasWorkflow/index.js";

const createNotCompletedError = (data: { pageId: string; state: unknown }) => {
    return new WebinyError(
        "Cannot publish page because its workflow state is not completed.",
        "WORKFLOW_STATE_NOT_COMPLETED",
        { app: WB_PAGE_APP, ...data }
    );
};

class ValidateWorkflowStateOnPageBeforePublishImpl
    implements PageBeforePublishEventHandler.Interface
{
    constructor(
        private getTargetState: GetTargetWorkflowStateUseCase.Interface,
        private hasWorkflow: HasWorkflowUseCase.Interface
    ) {}

    async handle(event: PageBeforePublishEventHandler.Event): Promise<void> {
        const { original: page } = event.payload;

        const stateResult = await this.getTargetState.execute({
            app: WB_PAGE_APP,
            targetRevisionId: page.id
        });

        if (stateResult.isFail()) {
            // A refused or failed read must not let the page be published past its review.
            if (stateResult.error.code !== "Workflows/State/NotFound") {
                throw stateResult.error;
            }
            /*
             * The revision has no active review: it was never requested, or it was cancelled.
             * That is only fine when pages have no workflow.
             */
            const hasWorkflow = await this.hasWorkflow.execute(WB_PAGE_APP);
            if (hasWorkflow.isFail()) {
                throw hasWorkflow.error;
            }
            if (hasWorkflow.value) {
                throw createNotCompletedError({ pageId: page.id, state: null });
            }
            return;
        }

        const state = stateResult.value;

        if (state?.done) {
            return;
        }

        throw createNotCompletedError({ pageId: page.id, state: { ...state } });
    }
}

export const ValidateWorkflowStateOnPageBeforePublish =
    PageBeforePublishEventHandler.createImplementation({
        implementation: ValidateWorkflowStateOnPageBeforePublishImpl,
        dependencies: [GetTargetWorkflowStateUseCase, HasWorkflowUseCase]
    });
