import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowsNotAuthorizedError } from "~/domain/permissions/errors.js";
import type { ListBlockingReviewsParams } from "~/review/appGateway/IReviewAppGateway.js";
import type { BlockingReview } from "~/review/domain/types.js";

export interface IListBlockingReviewsErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = IListBlockingReviewsErrors[keyof IListBlockingReviewsErrors];

/*
 * The reviews in progress of the given targets, for the bulk pre-check (R265). The Website Builder
 * answers an empty list without a request. A failure is the failed `Result`: the API's error as a
 * `GatewayError` with its code and data, recognized with `error.is(code)`.
 */
export interface IListBlockingReviewsUseCase {
    execute(params: ListBlockingReviewsParams): Promise<Result<BlockingReview[], UseCaseError>>;
}

export const ListBlockingReviewsUseCase = createAbstraction<IListBlockingReviewsUseCase>(
    "Workflows/ListBlockingReviewsUseCase"
);

export namespace ListBlockingReviewsUseCase {
    export type Interface = IListBlockingReviewsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<BlockingReview[], UseCaseError>>;
    export type Params = ListBlockingReviewsParams;
}
