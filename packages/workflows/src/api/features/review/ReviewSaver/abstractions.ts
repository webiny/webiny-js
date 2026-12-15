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

/**
 * The single save path for reviews (R10, D19, D52): prepare the review-level fields, persist
 * (create a new review, update an existing one; a deleted one is not re-created), write the facts' assignment records (R117; a failed write is only logged),
 * sync `system.workflow`, hand the review and its facts to the `ReviewNotificationQueue` (the
 * notifications run in a background task), then publish one event per recorded fact. A failed sync keeps the save
 * and the events and returns `ReviewTargetSyncError` (R16). A failed persist aborts the step run
 * tasks started by the recorded reaches (R143) before returning the persistence error.
 */
export const ReviewSaver = createAbstraction<IReviewSaver>("ReviewSaver");

export namespace ReviewSaver {
    export type Interface = IReviewSaver;
    export type Error = ReviewSaverError;
    export type Return = Promise<Result<ReviewData, ReviewSaverError>>;
}
