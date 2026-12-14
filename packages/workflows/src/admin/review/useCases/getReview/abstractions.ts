import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { ReviewNotFoundError } from "~/admin/domain/review/errors.js";
import type { GetReviewGatewayParams } from "~/admin/review/gateway/params.js";
import type { ReviewWithFlags } from "~/admin/review/domain/types.js";

export type GetReviewUseCaseParams = GetReviewGatewayParams;

export interface IGetReviewErrors {
    notFound: ReviewNotFoundError;
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetReviewErrors[keyof IGetReviewErrors];

/*
 * One review with the viewer's flags. A failure is the failed `Result`: the API's error as a
 * `DomainError` with its code and data, recognized with `error.is(code)`.
 */
export interface IGetReviewUseCase {
    execute(params: GetReviewUseCaseParams): Promise<Result<ReviewWithFlags, UseCaseError>>;
}

export const GetReviewUseCase = createAbstraction<IGetReviewUseCase>("Workflows/GetReviewUseCase");

export namespace GetReviewUseCase {
    export type Interface = IGetReviewUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewWithFlags, UseCaseError>>;
    export type Params = GetReviewUseCaseParams;
}
