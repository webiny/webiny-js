import { EntryAfterUnpublishEventHandler } from "@webiny/api-headless-cms/features/contentEntry/UnpublishEntry/events";
import { CancelScheduledActionUseCase } from "@webiny/api-scheduler/exports/api/scheduler.js";
import { ListScheduledActionsUseCase } from "@webiny/api-scheduler/exports/api/scheduler.js";
import { ScheduledActionTypeUnpublish } from "@webiny/api-scheduler/exports/api/scheduler.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { createNamespace } from "~/utils/namespace.js";

/**
 * Cancels scheduled action when an entry is manually unpublished
 *
 * When a user manually unpublishes an entry revision, any scheduled unpublish
 * action for that revision should be canceled since the manual action
 * takes precedence.
 */
class CancelScheduledActionOnUnpublishHandlerImpl
    implements EntryAfterUnpublishEventHandler.Interface
{
    constructor(
        private listScheduledActions: ListScheduledActionsUseCase.Interface,
        private cancelScheduledAction: CancelScheduledActionUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    async handle(event: EntryAfterUnpublishEventHandler.Event): Promise<void> {
        const { entry, model } = event.payload;

        // Skip private models
        if (model.isPrivate) {
            return;
        }

        const actionsResult = await this.listScheduledActions.execute({
            where: {
                namespace: createNamespace(model),
                actionType: ScheduledActionTypeUnpublish,
                targetId: entry.id
            }
        });

        if (actionsResult.isFail()) {
            this.logger.error(
                { error: actionsResult.error },
                "Could not list scheduled actions to cancel."
            );
            return;
        }

        const actions = actionsResult.value.items;

        for (const action of actions) {
            const cancelRes = await this.cancelScheduledAction.execute(action);
            if (cancelRes.isFail()) {
                // Silently ignore errors - this is non-critical cleanup.
                // Entry was unpublished successfully, cancelling scheduled actions is best-effort.
            }
        }
    }
}

export const CancelScheduledActionOnUnpublishEventHandler =
    EntryAfterUnpublishEventHandler.createImplementation({
        implementation: CancelScheduledActionOnUnpublishHandlerImpl,
        dependencies: [ListScheduledActionsUseCase, CancelScheduledActionUseCase, Logger]
    });
