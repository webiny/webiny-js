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
import type { ListReviewsUseCase } from "@webiny/workflows/api/features/review/ListReviews/index.js";
import type { ReviewListScope } from "@webiny/workflows/shared/review/ReviewListScope.js";
import type { ReviewListSort } from "@webiny/workflows/shared/review/ReviewListSort.js";

export interface ListWebsiteBuilderPageReviewsInput {
    /** `all` is open to everyone: every review with `reassign`, else the viewer's own (B7). */
    scope: ReviewListScope;
    /** Title words and the review state, on every scope (B2 design 1). */
    where?: ReviewListWhere | null;
    /** Default per scope and state (`ReviewListFilter.defaultSort()`, D119). */
    sort?: ReviewListSort | null;
    /** Default 20, at most 100 (R92). */
    limit?: number | null;
    /** `meta.cursor` of the previous page. */
    after?: string | null;
}

export interface ListWebsiteBuilderPageReviewsOutput {
    items: ReviewWithViewerFlags[];
    meta: ReviewListMeta;
}

export interface IListWebsiteBuilderPageReviewsUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    list: ListReviewsUseCase.Error;
}

type UseCaseError =
    IListWebsiteBuilderPageReviewsUseCaseErrors[keyof IListWebsiteBuilderPageReviewsUseCaseErrors];

export interface IListWebsiteBuilderPageReviewsUseCase {
    execute(
        input: ListWebsiteBuilderPageReviewsInput
    ): Promise<Result<ListWebsiteBuilderPageReviewsOutput, UseCaseError>>;
}

/**
 * The viewer's page review lists (spec 11, D47, D133): `wb.page` reviews only, each row a page the
 * Website Builder page list would show the viewer (D76, Q77): own pages only with an own-only
 * permission, none in a folder the viewer cannot read. Each row carries the viewer's flags. The
 * `all` scope is every review for a viewer with `reassign`, else the reviews that involve the
 * viewer (B7).
 */
export const ListWebsiteBuilderPageReviewsUseCase =
    createAbstraction<IListWebsiteBuilderPageReviewsUseCase>(
        "ListWebsiteBuilderPageReviewsUseCase"
    );

export namespace ListWebsiteBuilderPageReviewsUseCase {
    export type Interface = IListWebsiteBuilderPageReviewsUseCase;
    export type Input = ListWebsiteBuilderPageReviewsInput;
    export type Output = ListWebsiteBuilderPageReviewsOutput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ListWebsiteBuilderPageReviewsOutput, UseCaseError>>;
}
