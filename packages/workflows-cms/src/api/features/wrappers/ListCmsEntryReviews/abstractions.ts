import { createAbstraction, type Result } from "@webiny/feature/api";
import type {
    ReviewListMeta,
    ReviewListWhere,
    ReviewWithViewerFlags
} from "@webiny/workflows/api/domain/review/types.js";
import type {
    WorkflowsNotAuthenticatedError,
    WorkflowsNotAuthorizedError
} from "@webiny/workflows/api/domain/permissions/errors.js";
import type { ReviewPersistenceError } from "@webiny/workflows/api/domain/review/errors.js";
import type { ListReviewsUseCase } from "@webiny/workflows/api/features/review/ListReviews/index.js";
import type { ReviewListScope } from "@webiny/workflows/shared/review/ReviewListScope.js";
import type { ReviewListSort } from "@webiny/workflows/shared/review/ReviewListSort.js";

export interface ListCmsEntryReviewsWhere extends ReviewListWhere {
    /** Only the reviews of this model (the model id, without `cms.`, R94). */
    modelId?: string | null;
}

export interface ListCmsEntryReviewsInput {
    /** `all` is open to everyone: every review with `reassign`, else the viewer's own (B7). */
    scope: ReviewListScope;
    where?: ListCmsEntryReviewsWhere | null;
    /** Default per scope and state (`ReviewListFilter.defaultSort()`, D119). */
    sort?: ReviewListSort | null;
    /** Default 20, max 100 (R92). */
    limit?: number | null;
    /** `meta.cursor` of the previous page. */
    after?: string | null;
}

export interface ListCmsEntryReviewsResult {
    items: ReviewWithViewerFlags[];
    meta: ReviewListMeta;
}

export interface IListCmsEntryReviewsUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    persistence: ReviewPersistenceError;
    list: ListReviewsUseCase.Error;
}

type UseCaseError = IListCmsEntryReviewsUseCaseErrors[keyof IListCmsEntryReviewsUseCaseErrors];

export interface IListCmsEntryReviewsUseCase {
    execute(
        input: ListCmsEntryReviewsInput
    ): Promise<Result<ListCmsEntryReviewsResult, UseCaseError>>;
}

/**
 * One page of a review list of the Headless CMS (spec 11, R94): only reviews of bindable models the
 * viewer can read, and only rows whose entry the CMS entry list would show the viewer (D76, Q77):
 * own entries only with an own-only permission, none in a folder the viewer cannot read. A custom
 * per-entry read check added with a decorator is not applied, as CMS lists do not apply it either.
 * The `all` scope is every review with `reassign`, else the ones that involve the viewer (B7).
 * Each row carries the viewer's flags (A43).
 */
export const ListCmsEntryReviewsUseCase = createAbstraction<IListCmsEntryReviewsUseCase>(
    "ListCmsEntryReviewsUseCase"
);

export namespace ListCmsEntryReviewsUseCase {
    export type Interface = IListCmsEntryReviewsUseCase;
    export type Input = ListCmsEntryReviewsInput;
    export type Where = ListCmsEntryReviewsWhere;
    export type Value = ListCmsEntryReviewsResult;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ListCmsEntryReviewsResult, UseCaseError>>;
}
