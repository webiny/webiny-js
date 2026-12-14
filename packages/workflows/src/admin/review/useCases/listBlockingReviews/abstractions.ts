import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { ListBlockingReviewsParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { WorkflowBlockingReview } from "~/shared/workflow/WorkflowBlockingReview.js";

export interface IListBlockingReviewsErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListBlockingReviewsErrors[keyof IListBlockingReviewsErrors];

/*
 * The reviews in progress of the given targets, for the bulk pre-check (R265). The Website Builder
 * answers an empty list without a request. A failure is the failed `Result`: the API's error as a
 * `DomainError` with its code and data, recognized with `error.is(code)`.
 */
export interface IListBlockingReviewsUseCase {
    execute(
        params: ListBlockingReviewsParams
    ): Promise<Result<WorkflowBlockingReview[], UseCaseError>>;
}

export const ListBlockingReviewsUseCase = createAbstraction<IListBlockingReviewsUseCase>(
    "Workflows/ListBlockingReviewsUseCase"
);

export namespace ListBlockingReviewsUseCase {
    export type Interface = IListBlockingReviewsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<WorkflowBlockingReview[], UseCaseError>>;
    export type Params = ListBlockingReviewsParams;
}
