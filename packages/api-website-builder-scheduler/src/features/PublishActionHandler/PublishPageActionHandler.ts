import { ScheduledActionHandler } from "@webiny/api-scheduler/exports/api/scheduler.js";
import { ScheduledActionType } from "@webiny/api-scheduler/exports/api/scheduler.js";
import { type IScheduledAction } from "@webiny/api-scheduler/exports/api/scheduler.js";
import { ScheduledActionTypePublish } from "@webiny/api-scheduler/exports/api/scheduler.js";
import { PublishPageUseCase } from "@webiny/api-website-builder/exports/api/website-builder/page.js";
import type { IScheduledActionPayload } from "~/types.js";
import { extractModelIdFromNamespace } from "~/utils/namespace.js";
import { SCHEDULED_ACTION_TYPE_PAGE } from "~/constants.js";

/**
 * Handles the scheduled "publish" action for Website Builder pages.
 */
class PublishPageActionHandlerImpl implements ScheduledActionHandler.Interface {
    constructor(private publishPageUseCase: PublishPageUseCase.Interface) {}

    public canHandle(namespace: string, actionType: ScheduledActionType): boolean {
        return (
            extractModelIdFromNamespace(namespace) === SCHEDULED_ACTION_TYPE_PAGE &&
            actionType === ScheduledActionTypePublish
        );
    }

    public async handle(action: IScheduledAction<IScheduledActionPayload>): Promise<void> {
        const result = await this.publishPageUseCase.execute({ id: action.targetId });
        if (result.isFail()) {
            console.error(`Failed to publish page "${action.targetId}":`, result.error);
            // The use case's own error (code and data kept), so the scheduler records it as
            // `ExecutionFailedError.originalError` (R103).
            throw result.error;
        }
    }
}

export const PublishPageActionHandler = ScheduledActionHandler.createImplementation({
    implementation: PublishPageActionHandlerImpl,
    dependencies: [PublishPageUseCase]
});
