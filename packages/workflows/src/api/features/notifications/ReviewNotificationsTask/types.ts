import type { ITaskOutput } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import type { ReviewFact } from "~/api/domain/review/facts.js";
import type { ReviewData } from "~/api/domain/review/types.js";

export interface ReviewNotificationItem {
    review: ReviewData;
    facts: ReviewFact[];
}

export interface ReviewNotificationsTaskInput {
    items: ReviewNotificationItem[];
}

export interface ReviewNotificationsTaskOutput extends ITaskOutput {
    // The position the next iteration starts at: the item and the fact in it.
    nextItem?: number;
    nextFact?: number;
}
