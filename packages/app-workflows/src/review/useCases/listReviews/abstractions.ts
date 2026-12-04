import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowsNotAuthorizedError } from "~/domain/permissions/errors.js";
import type { ListReviewsGatewayParams } from "~/review/gateway/params.js";
import type { ReviewListPage } from "~/review/domain/ReviewListPage.js";

export type ListReviewsUseCaseParams = ListReviewsGatewayParams;

export interface IListReviewsErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = IListReviewsErrors[keyof IListReviewsErrors];

/*
 * One page of the app's Content Reviews list; a missing meta reads as no more items. A failure is
 * the failed `Result`: the API's error as a `GatewayError` with its code and data, recognized with
 * `error.is(code)`.
 */
export interface IListReviewsUseCase {
    execute(params: ListReviewsUseCaseParams): Promise<Result<ReviewListPage, UseCaseError>>;
}

export const ListReviewsUseCase = createAbstraction<IListReviewsUseCase>(
    "Workflows/ListReviewsUseCase"
);

export namespace ListReviewsUseCase {
    export type Interface = IListReviewsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewListPage, UseCaseError>>;
    export type Params = ListReviewsUseCaseParams;
}
