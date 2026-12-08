import { BaseEvent } from "@webiny/app/features/eventPublisher/index.js";
import { ScheduleActionErrorEventHandler } from "./abstractions.js";
import { type ScheduleActionErrorEventPayload } from "./abstractions.js";

/**
 * Published by `SchedulePublishActionUseCase` and `ScheduleUnpublishActionUseCase` when the API
 * rejects scheduling an action. Webiny still shows its own error toast; a handler can react on top
 * of it.
 *
 * It covers scheduling only: a scheduled action that later fails while it runs in the background
 * publishes nothing here. A handler that throws is logged and changes nothing about the use case's
 * `Result`.
 */
export class ScheduleActionErrorEvent extends BaseEvent<ScheduleActionErrorEventPayload> {
    readonly eventType = "scheduleAction.error" as const;

    getHandlerAbstraction() {
        return ScheduleActionErrorEventHandler;
    }
}
