import { createAbstraction } from "@webiny/feature/admin";
import type { IEventHandler } from "@webiny/app/features/eventPublisher/index.js";
import type { SchedulePublishActionUseCase } from "~/features/schedulePublishAction/abstractions.js";
import type { ScheduleUnpublishActionUseCase } from "~/features/scheduleUnpublishAction/abstractions.js";
import type { ScheduledActionAfterScheduleFailedEvent } from "./events.js";

interface ScheduledActionAfterScheduleFailedEventPayloadBase {
    /** The id of the record the action was scheduled for (a page or entry revision). */
    id: string;
    /**
     * What kind of record it is, as the scheduler names it: `Cms/Entry/<modelId>` for CMS entries,
     * the Website Builder's own namespace for pages.
     */
    namespace: string;
}

/**
 * `error` is the same error as on the failed `Result` the use case returns. Narrow it with
 * `error.is(code)`: the API's own code and `data` are kept as they are, and the gateway's error is
 * in `error.reason`.
 */
export type ScheduledActionAfterScheduleFailedEventPayload =
    | (ScheduledActionAfterScheduleFailedEventPayloadBase & {
          action: "publish";
          error: SchedulePublishActionUseCase.Error;
      })
    | (ScheduledActionAfterScheduleFailedEventPayloadBase & {
          action: "unpublish";
          error: ScheduleUnpublishActionUseCase.Error;
      });

/** Reacts to an action the API refused to schedule. */
export const ScheduledActionAfterScheduleFailedEventHandler = createAbstraction<
    IEventHandler<ScheduledActionAfterScheduleFailedEvent>
>("Scheduler/ScheduledActionAfterScheduleFailedEventHandler");

export namespace ScheduledActionAfterScheduleFailedEventHandler {
    export type Interface = IEventHandler<ScheduledActionAfterScheduleFailedEvent>;
    export type Event = ScheduledActionAfterScheduleFailedEvent;
}
