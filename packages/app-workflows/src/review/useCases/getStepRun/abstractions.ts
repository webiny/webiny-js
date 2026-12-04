import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowsNotAuthorizedError } from "~/domain/permissions/errors.js";
import type { ReviewNotFoundError } from "~/domain/review/errors.js";
import type { ReviewStepRunGoneError } from "~/domain/review/errors.js";
import type { ReviewStepRunNotFoundError } from "~/domain/review/errors.js";
import type { GetStepRunGatewayParams } from "~/review/gateway/params.js";
import type { ReviewStepRunInfo } from "~/review/domain/types.js";

export type GetStepRunUseCaseParams = GetStepRunGatewayParams;

export interface IGetStepRunErrors {
    notFound: ReviewNotFoundError;
    stepRunNotFound: ReviewStepRunNotFoundError;
    stepRunGone: ReviewStepRunGoneError;
    notAuthorized: WorkflowsNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = IGetStepRunErrors[keyof IGetStepRunErrors];

/*
 * What happened in one run of an automated step, failing with `Workflows/Review/StepRunNotFound`
 * when its task record is gone (R257). A failure is the failed `Result`: the API's error as a
 * `GatewayError` with its code and data, recognized with `error.is(code)`.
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
