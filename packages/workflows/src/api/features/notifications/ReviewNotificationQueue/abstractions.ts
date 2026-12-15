import { createAbstraction } from "@webiny/feature/api";
import type { ReviewNotificationItem } from "../ReviewNotificationsTask/types.js";

export interface IReviewNotificationQueue {
    // Hands a saved review and its facts over for notification. Outside `batch` it starts a task
    // at once; inside `batch` it holds the item for the batch's single task. Never rejects.
    enqueue(item: ReviewNotificationItem): Promise<void>;
    // Runs `work`, then starts ONE task for every item enqueued meanwhile, also when `work`
    // throws. A bulk operation that saves several reviews wraps itself in it. Nested calls share
    // the outermost batch.
    batch<T>(work: () => Promise<T>): Promise<T>;
}

export const ReviewNotificationQueue = createAbstraction<IReviewNotificationQueue>(
    "Workflows/ReviewNotificationQueue"
);

export namespace ReviewNotificationQueue {
    export type Interface = IReviewNotificationQueue;
    export type Item = ReviewNotificationItem;
}
