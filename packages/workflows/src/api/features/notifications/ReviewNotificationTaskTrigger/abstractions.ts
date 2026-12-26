import { createAbstraction } from "@webiny/feature/api";
import type { ReviewNotificationItem } from "../ReviewNotificationsTask/types.js";

export interface ReviewNotificationTriggerParams {
    items: ReviewNotificationItem[];
}

export interface IReviewNotificationTaskTrigger {
    trigger(params: ReviewNotificationTriggerParams): Promise<void>;
}

export const ReviewNotificationTaskTrigger = createAbstraction<IReviewNotificationTaskTrigger>(
    "Workflows/ReviewNotificationTaskTrigger"
);

export namespace ReviewNotificationTaskTrigger {
    export type Interface = IReviewNotificationTaskTrigger;
    export type Params = ReviewNotificationTriggerParams;
}
