import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewListMeta } from "@webiny/workflows/api/domain/review/types.js";
import type { ReviewListWhere } from "@webiny/workflows/api/domain/review/types.js";
import type { ReviewWithViewerFlags } from "@webiny/workflows/api/domain/review/types.js";
import type { WorkflowsNotAuthenticatedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { ListReviewsUseCase } from "@webiny/workflows/api/features/review/ListReviews/index.js";
import type { ReviewListScope } from "@webiny/workflows/shared/review/ReviewListScope.js";
import type { ReviewListSort } from "@webiny/workflows/shared/review/ReviewListSort.js";

export interface ListWebsiteBuilderPageReviewsInput {
    scope: ReviewListScope;
    where?: ReviewListWhere | null;
    sort?: ReviewListSort | null;
    limit?: number | null;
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
