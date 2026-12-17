import { createAbstraction } from "@webiny/feature/api";
import type { WorkflowBlockingReview } from "~/shared/workflow/WorkflowBlockingReview.js";

export const MAX_BLOCKING_REVIEWS = 5;

export const MAX_BLOCKING_REVIEW_CHECKS = 50;

export type BlockingReviewsReadCheck = (
    reviews: WorkflowBlockingReview[]
) => Promise<WorkflowBlockingReview[]>;

export interface IReadableBlockingReviewsService {
    filter(
        reviews: WorkflowBlockingReview[],
        filterReadable: BlockingReviewsReadCheck
    ): Promise<WorkflowBlockingReview[]>;
}

export const ReadableBlockingReviewsService = createAbstraction<IReadableBlockingReviewsService>(
    "ReadableBlockingReviewsService"
);

export namespace ReadableBlockingReviewsService {
    export type Interface = IReadableBlockingReviewsService;
    export type ReadCheck = BlockingReviewsReadCheck;
    export type Reviews = WorkflowBlockingReview[];
    export type Return = Promise<WorkflowBlockingReview[]>;
}
