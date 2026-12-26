import { createAbstraction } from "@webiny/feature/api";
import type { ReviewFact } from "~/api/domain/review/facts.js";
import type { ReviewData } from "~/api/domain/review/types.js";

export interface ReviewNotificationHandlerParams {
    review: ReviewData;
    fact: ReviewFact;
}

export interface IReviewNotificationHandler {
    canHandle(fact: ReviewFact): boolean;
    handle(params: ReviewNotificationHandlerParams): Promise<void>;
}

export const ReviewNotificationHandler = createAbstraction<IReviewNotificationHandler>(
    "Workflows/ReviewNotificationHandler"
);

export namespace ReviewNotificationHandler {
    export type Interface = IReviewNotificationHandler;
    export type Params = ReviewNotificationHandlerParams;
}
