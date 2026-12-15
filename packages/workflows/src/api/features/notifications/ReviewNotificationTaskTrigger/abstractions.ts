import { createAbstraction } from "@webiny/feature/api";
import type { ReviewNotificationItem } from "../ReviewNotificationsTask/types.js";

export interface ReviewNotificationTriggerParams {
    items: ReviewNotificationItem[];
}

export interface IReviewNotificationTaskTrigger {
    // Starts one review notifications task for all the items. Items without a fact some
    // `ReviewNotificationHandler` handles are left out; with none left, no task starts. Never
    // rejects: a failed or throwing start is logged and the save that called it stays successful
    // (R196).
    trigger(params: ReviewNotificationTriggerParams): Promise<void>;
}

export const ReviewNotificationTaskTrigger = createAbstraction<IReviewNotificationTaskTrigger>(
    "Workflows/ReviewNotificationTaskTrigger"
);

export namespace ReviewNotificationTaskTrigger {
    export type Interface = IReviewNotificationTaskTrigger;
    export type Params = ReviewNotificationTriggerParams;
}
