import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { ReviewNotFoundError } from "~/admin/domain/review/errors.js";
import type { ReviewStepRunGoneError } from "~/admin/domain/review/errors.js";
import type { ReviewStepRunNotFoundError } from "~/admin/domain/review/errors.js";
import type { GetStepRunGatewayParams } from "~/admin/review/gateway/params.js";
import type { ReviewStepRunInfo } from "~/admin/review/domain/types.js";

export type GetStepRunUseCaseParams = GetStepRunGatewayParams;

export interface IGetStepRunErrors {
    notFound: ReviewNotFoundError;
    stepRunNotFound: ReviewStepRunNotFoundError;
    stepRunGone: ReviewStepRunGoneError;
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetStepRunErrors[keyof IGetStepRunErrors];

/*
 * What happened in one run of an automated step, failing with `Workflows/Review/StepRunNotFound`
 * when its task record is gone (R257). A failure is the failed `Result`: the API's error as a
 * `DomainError` with its code and data, recognized with `error.is(code)`.
 */
export interface IGetStepRunUseCase {
    execute(params: GetStepRunUseCaseParams): Promise<Result<ReviewStepRunInfo, UseCaseError>>;
}

export const GetStepRunUseCase = createAbstraction<IGetStepRunUseCase>(
    "Workflows/GetStepRunUseCase"
);

export namespace GetStepRunUseCase {
    export type Interface = IGetStepRunUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewStepRunInfo, UseCaseError>>;
    export type Params = GetStepRunUseCaseParams;
}
