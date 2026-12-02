import { WebinyError } from "@webiny/error";
import { EntryBeforePublishEventHandler } from "@webiny/api-headless-cms/features/contentEntry/PublishEntry/events.js";
import { createWorkflowAppName } from "~/utils/appName.js";
import { isModelAllowed } from "~/utils/modelAllowed.js";
import { GetTargetWorkflowStateUseCase } from "@webiny/api-workflows/features/workflowState/GetTargetWorkflowState/index.js";
import { HasWorkflowUseCase } from "@webiny/api-workflows/features/internal/HasWorkflow/index.js";

const createNotCompletedError = (data: { app: string; entryId: string; state: unknown }) => {
    return new WebinyError(
        "Cannot publish entry because its workflow state is not completed.",
        "WORKFLOW_STATE_NOT_COMPLETED",
        data
    );
};

class ValidateWorkflowStateOnEntryBeforePublishImpl
    implements EntryBeforePublishEventHandler.Interface
{
    constructor(
        private getTargetState: GetTargetWorkflowStateUseCase.Interface,
        private hasWorkflow: HasWorkflowUseCase.Interface
    ) {}

    async handle(event: EntryBeforePublishEventHandler.Event): Promise<void> {
        const { model, entry } = event.payload;

        if (!isModelAllowed(model)) {
            return;
        }

        const app = createWorkflowAppName({ model });

        const stateResult = await this.getTargetState.execute({ app, targetRevisionId: entry.id });

        if (stateResult.isFail()) {
            // A refused or failed read must not let the entry be published past its review.
            if (stateResult.error.code !== "Workflows/State/NotFound") {
                throw stateResult.error;
            }
            /*
             * The revision has no active review: it was never requested, or it was cancelled.
             * That is only fine when the model has no workflow. With a workflow, every revision
             * must pass its review before it can be published.
             */
            const hasWorkflow = await this.hasWorkflow.execute(app);
            if (hasWorkflow.isFail()) {
                throw hasWorkflow.error;
            }
            if (hasWorkflow.value) {
                throw createNotCompletedError({ app, entryId: entry.id, state: null });
            }
            return;
        }

        const state = stateResult.value;

        if (state?.done) {
            entry.system = {
                ...entry.system,
                workflow: null
            };
            return;
        }

        throw createNotCompletedError({ app, entryId: entry.id, state: { ...state } });
    }
}

export const ValidateWorkflowStateOnEntryBeforePublish =
    EntryBeforePublishEventHandler.createImplementation({
        implementation: ValidateWorkflowStateOnEntryBeforePublishImpl,
        dependencies: [GetTargetWorkflowStateUseCase, HasWorkflowUseCase]
    });
