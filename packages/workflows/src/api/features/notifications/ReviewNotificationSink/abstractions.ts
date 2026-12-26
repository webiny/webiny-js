import { createAbstraction } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { WorkflowNotificationEvent } from "~/api/domain/notifications/types.js";
import type { NotificationDelivery } from "~/api/features/notifications/ReviewNotifierService/abstractions.js";

export interface ReviewNotificationSinkParams {
    review: ReviewData;
    stepId: string | null;
    event: WorkflowNotificationEvent;
    deliveries: NotificationDelivery[];
}

export interface IReviewNotificationSink {
    receive(params: ReviewNotificationSinkParams): Promise<void>;
}

export const ReviewNotificationSink =
    createAbstraction<IReviewNotificationSink>("ReviewNotificationSink");

export namespace ReviewNotificationSink {
    export type Interface = IReviewNotificationSink;
    export type Params = ReviewNotificationSinkParams;
}
