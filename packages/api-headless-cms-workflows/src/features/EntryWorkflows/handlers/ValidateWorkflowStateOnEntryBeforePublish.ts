import { WebinyError } from "@webiny/error";
import { EntryBeforePublishEventHandler } from "@webiny/api-headless-cms/features/contentEntry/PublishEntry/events.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { createWorkflowAppName } from "~/utils/appName.js";
import { isModelAllowed } from "~/utils/modelAllowed.js";
import { GetTargetWorkflowStateUseCase } from "@webiny/api-workflows/features/workflowState/GetTargetWorkflowState/index.js";
import { ListWorkflowsUseCase } from "@webiny/api-workflows/features/workflow/ListWorkflows/index.js";

class ValidateWorkflowStateOnEntryBeforePublishImpl
    implements EntryBeforePublishEventHandler.Interface
{
    constructor(
        private identityContext: IdentityContext.Interface,
        private listWorkflows: ListWorkflowsUseCase.Interface,
        private getTargetState: GetTargetWorkflowStateUseCase.Interface
    ) {}

    async handle(event: EntryBeforePublishEventHandler.Event): Promise<void> {
        const { model, entry } = event.payload;

        if (!isModelAllowed(model)) {
            return;
        }

        const app = createWorkflowAppName({ model });

        const stateResult = await this.getTargetState.execute({ app, targetRevisionId: entry.id });

        if (stateResult.isFail()) {
            // A refused read must not let the entry be published past its review.
            if (stateResult.error.code === "Workflows/State/NotAuthorized") {
                throw stateResult.error;
            }
            /*
             * The revision has no active review: it was never requested, or it was cancelled.
             * That is only fine when the model has no workflow. With a workflow, every revision
             * must pass its review before it can be published.
             */
            if (await this.hasWorkflow(app)) {
                throw this.createNotCompletedError({ app, entryId: entry.id, state: null });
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

        throw this.createNotCompletedError({ app, entryId: entry.id, state: { ...state } });
    }

    /*
     * Whether a workflow applies is a rule of the model, not something the identity reads, so the
     * lookup runs without authorization. A content editor may not be allowed to list workflows.
     */
    private async hasWorkflow(app: string): Promise<boolean> {
        const result = await this.identityContext.withoutAuthorization(() => {
            return this.listWorkflows.execute({ where: { app }, limit: 1 });
        });
        if (result.isFail()) {
            throw result.error;
        }
        return result.value.items.length > 0;
    }

    private createNotCompletedError(data: { app: string; entryId: string; state: unknown }) {
        return new WebinyError(
            "Cannot publish entry because its workflow state is not completed.",
            "WORKFLOW_STATE_NOT_COMPLETED",
            data
        );
    }
}

export const ValidateWorkflowStateOnEntryBeforePublish =
    EntryBeforePublishEventHandler.createImplementation({
        implementation: ValidateWorkflowStateOnEntryBeforePublishImpl,
        dependencies: [IdentityContext, ListWorkflowsUseCase, GetTargetWorkflowStateUseCase]
    });
