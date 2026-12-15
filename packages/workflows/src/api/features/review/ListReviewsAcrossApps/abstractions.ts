import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ReviewListMeta } from "~/api/domain/review/types.js";
import type { ReviewListWhere } from "~/api/domain/review/types.js";
import type { ReviewWithViewerFlags } from "~/api/domain/review/types.js";
import type { WorkflowsNotAuthenticatedError } from "~/api/domain/permissions/errors.js";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";
import type { ListReviewsUseCase } from "~/api/features/review/ListReviews/index.js";
import type { ReviewListScope } from "~/shared/review/ReviewListScope.js";
import type { ReviewListSort } from "~/shared/review/ReviewListSort.js";

/** The scopes the dashboard lists across apps (D1). */
export type ReviewsAcrossAppsScope = Extract<
    ReviewListScope,
    "assignedToMe" | "pool" | "myRequests"
>;

export interface ListReviewsAcrossAppsInput {
    scope: ReviewsAcrossAppsScope;
    where?: ReviewListWhere | null;
    /** Default per scope and state (`ReviewListFilter.defaultSort()`, D119). */
    sort?: ReviewListSort | null;
    /** Default 20, max 100 (R92). */
    limit?: number | null;
    /** `meta.cursor` of the previous page. */
    after?: string | null;
}

export interface ListReviewsAcrossAppsResult {
    items: ReviewWithViewerFlags[];
    meta: ReviewListMeta;
}

export interface IListReviewsAcrossAppsUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    persistence: ReviewPersistenceError;
    list: ListReviewsUseCase.Error;
}

type UseCaseError = IListReviewsAcrossAppsUseCaseErrors[keyof IListReviewsAcrossAppsUseCaseErrors];

export interface IListReviewsAcrossAppsUseCase {
    execute(
        input: ListReviewsAcrossAppsInput
    ): Promise<Result<ListReviewsAcrossAppsResult, UseCaseError>>;
}

/**
 * One page of the viewer's reviews across every app (D1): the reviews assigned to them, their
 * pool or their requests. Rows come from the review records only, no content is read. The read
 * filter is every app's `ReviewListReadFilterProvider` merged (C1), so a row is listed exactly
 * when its app's own review list would list it; one `ListReviewsUseCase` call. Each row carries
 * the viewer's flags (A43).
 */
export const ListReviewsAcrossAppsUseCase = createAbstraction<IListReviewsAcrossAppsUseCase>(
    "ListReviewsAcrossAppsUseCase"
);

export namespace ListReviewsAcrossAppsUseCase {
    export type Interface = IListReviewsAcrossAppsUseCase;
    export type Input = ListReviewsAcrossAppsInput;
    export type Scope = ReviewsAcrossAppsScope;
    export type Value = ListReviewsAcrossAppsResult;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ListReviewsAcrossAppsResult, UseCaseError>>;
}
