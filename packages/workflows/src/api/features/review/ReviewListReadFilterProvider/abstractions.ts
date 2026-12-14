import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ReviewListReadFilter } from "~/api/domain/review/types.js";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";

export interface IReviewListReadFilterProvider {
    /**
     * The review list read filter (Q77) of the current identity over the app's namespaces. A
     * failed permission or folder permission read is a persistence error (R87).
     */
    build(): Promise<Result<ReviewListReadFilter, ReviewPersistenceError>>;
}

/**
 * One app's part of the read filter of a review list across apps. One implementation per app,
 * registered by the app adapters; `ListReviewsAcrossAppsUseCase` merges
 * them all. Permissions and folder rules only: no content is read.
 */
export const ReviewListReadFilterProvider = createAbstraction<IReviewListReadFilterProvider>(
    "ReviewListReadFilterProvider"
);

export namespace ReviewListReadFilterProvider {
    export type Interface = IReviewListReadFilterProvider;
    export type Return = Promise<Result<ReviewListReadFilter, ReviewPersistenceError>>;
}
