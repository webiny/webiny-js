import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewListMeta } from "@webiny/workflows/api/domain/review/types.js";
import type { ReviewListWhere } from "@webiny/workflows/api/domain/review/types.js";
import type { ReviewWithViewerFlags } from "@webiny/workflows/api/domain/review/types.js";
import type { WorkflowsNotAuthenticatedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { ReviewPersistenceError } from "@webiny/workflows/api/domain/review/errors.js";
import type { ListReviewsUseCase } from "@webiny/workflows/api/features/review/ListReviews/index.js";
import type { ReviewListScope } from "@webiny/workflows/shared/review/ReviewListScope.js";
import type { ReviewListSort } from "@webiny/workflows/shared/review/ReviewListSort.js";

export interface ListCmsEntryReviewsWhere extends ReviewListWhere {
    modelId?: string | null;
}

export interface ListCmsEntryReviewsInput {
    scope: ReviewListScope;
    where?: ListCmsEntryReviewsWhere | null;
    sort?: ReviewListSort | null;
    limit?: number | null;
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
