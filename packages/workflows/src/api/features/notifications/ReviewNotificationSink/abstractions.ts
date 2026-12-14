import { createAbstraction } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { WorkflowNotificationEvent } from "~/api/domain/notifications/types.js";
import type { NotificationDelivery } from "~/api/features/notifications/ReviewNotifierService/abstractions.js";

export interface ReviewNotificationSinkParams {
    review: ReviewData;
    /** The step the notification is about; `null` for review-level events. */
    stepId: string | null;
    event: WorkflowNotificationEvent;
    /** Never empty: every delivery has at least one recipient, each id once per delivery. */
    deliveries: NotificationDelivery[];
}

export interface IReviewNotificationSink {
    /**
     * Gets every notification the notifier sends, after its websocket frames. A sink picks the
     * events it handles and ignores the rest. It should catch and log its own failures; one that
     * throws is logged by the notifier and never fails the review action (R87).
     */
    receive(params: ReviewNotificationSinkParams): Promise<void>;
}

/**
 * Where review notifications are also kept, e.g. the admin inbox (D6). Registered by other
 * packages (`@webiny/notifications-integrations`), any number of them; none by the engine, so
 * without one only the websocket and the step's transports are used.
 */
export const ReviewNotificationSink =
    createAbstraction<IReviewNotificationSink>("ReviewNotificationSink");

export namespace ReviewNotificationSink {
    export type Interface = IReviewNotificationSink;
    export type Params = ReviewNotificationSinkParams;
}
