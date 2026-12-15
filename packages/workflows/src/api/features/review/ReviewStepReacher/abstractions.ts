import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { Review } from "~/api/domain/review/Review.js";
import type { Actor } from "~/api/domain/review/types.js";
import type { ReviewInvalidStateError } from "~/api/domain/review/errors.js";
import type { ReviewStepNotCurrentError } from "~/api/domain/review/errors.js";

export type ReviewStepReacherError = ReviewInvalidStateError | ReviewStepNotCurrentError;

export interface ReviewStepReacherParams {
    review: Review;
    actor: Actor;
    now: string;
}

export interface IReviewStepReacher {
    reach(params: ReviewStepReacherParams): Promise<Result<void, ReviewStepReacherError>>;
}

export const ReviewStepReacher = createAbstraction<IReviewStepReacher>("ReviewStepReacher");

export namespace ReviewStepReacher {
    export type Interface = IReviewStepReacher;
    export type Params = ReviewStepReacherParams;
    export type Error = ReviewStepReacherError;
}
