import { createAbstraction, type Result } from "@webiny/feature/api";
import type { Review } from "~/api/domain/review/Review.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import type {
    ReviewNotFoundError,
    ReviewPersistenceError,
    ReviewTargetSyncError
} from "~/api/domain/review/errors.js";

export type ReviewSaverError = ReviewNotFoundError | ReviewPersistenceError | ReviewTargetSyncError;

export interface IReviewSaver {
    save(review: Review): Promise<Result<ReviewData, ReviewSaverError>>;
}

export const ReviewSaver = createAbstraction<IReviewSaver>("ReviewSaver");

export namespace ReviewSaver {
    export type Interface = IReviewSaver;
    export type Error = ReviewSaverError;
    export type Return = Promise<Result<ReviewData, ReviewSaverError>>;
}
