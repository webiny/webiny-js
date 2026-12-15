import { createAbstraction } from "@webiny/feature/api";
import type { ReviewFact } from "~/api/domain/review/facts.js";
import type { ReviewData } from "~/api/domain/review/types.js";

export interface ReviewNotificationHandlerParams {
    review: ReviewData;
    fact: ReviewFact;
}

export interface IReviewNotificationHandler {
    // True for the fact types this handler notifies about. The task and the trigger call it
    // before `handle`.
    canHandle(fact: ReviewFact): boolean;
    // Runs only inside the review notifications task, once per fact it can handle. Must catch its
    // own errors (R87).
    handle(params: ReviewNotificationHandlerParams): Promise<void>;
}

// Sends the notifications of one review fact. Implemented by the engine's notification handlers
// and by the integrations; the review notifications task is the only caller.
export const ReviewNotificationHandler = createAbstraction<IReviewNotificationHandler>(
    "Workflows/ReviewNotificationHandler"
);

export namespace ReviewNotificationHandler {
    export type Interface = IReviewNotificationHandler;
    export type Params = ReviewNotificationHandlerParams;
}
