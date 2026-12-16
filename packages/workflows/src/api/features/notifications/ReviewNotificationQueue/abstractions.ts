import { createAbstraction } from "@webiny/feature/api";
import type { ReviewNotificationItem } from "../ReviewNotificationsTask/types.js";

export interface IReviewNotificationQueue {
    enqueue(item: ReviewNotificationItem): Promise<void>;
    batch<T>(work: () => Promise<T>): Promise<T>;
}

export const ReviewNotificationQueue = createAbstraction<IReviewNotificationQueue>(
    "Workflows/ReviewNotificationQueue"
);

export namespace ReviewNotificationQueue {
    export type Interface = IReviewNotificationQueue;
    export type Item = ReviewNotificationItem;
}
