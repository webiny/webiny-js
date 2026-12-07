import { createAbstraction } from "@webiny/feature/admin";
import type { IEventHandler } from "@webiny/app/features/eventPublisher/index.js";
import type { SchedulePublishActionUseCase } from "~/features/schedulePublishAction/abstractions.js";
import type { ScheduleUnpublishActionUseCase } from "~/features/scheduleUnpublishAction/abstractions.js";
import type { ScheduleActionErrorEvent } from "./events.js";

interface ScheduleActionErrorEventPayloadBase {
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
export type ScheduleActionErrorEventPayload =
    | (ScheduleActionErrorEventPayloadBase & {
          action: "publish";
          error: SchedulePublishActionUseCase.Error;
      })
    | (ScheduleActionErrorEventPayloadBase & {
          action: "unpublish";
          error: ScheduleUnpublishActionUseCase.Error;
      });

/** Reacts to an action the API refused to schedule. */
export const ScheduleActionErrorEventHandler = createAbstraction<
    IEventHandler<ScheduleActionErrorEvent>
>("Scheduler/ScheduleActionErrorEventHandler");

export namespace ScheduleActionErrorEventHandler {
    export type Interface = IEventHandler<ScheduleActionErrorEvent>;
    export type Event = ScheduleActionErrorEvent;
}
