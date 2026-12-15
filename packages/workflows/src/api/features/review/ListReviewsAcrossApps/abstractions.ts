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

export type ReviewsAcrossAppsScope = Extract<
    ReviewListScope,
    "assignedToMe" | "pool" | "myRequests"
>;

export interface ListReviewsAcrossAppsInput {
    scope: ReviewsAcrossAppsScope;
    where?: ReviewListWhere | null;
    sort?: ReviewListSort | null;
    limit?: number | null;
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
