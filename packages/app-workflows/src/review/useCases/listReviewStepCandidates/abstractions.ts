import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowsNotAuthorizedError } from "~/domain/permissions/errors.js";
import type { ReviewNotFoundError } from "~/domain/review/errors.js";
import type { ListReviewStepCandidatesGatewayParams } from "~/review/gateway/params.js";
import type { StepCandidate } from "~/review/domain/types.js";

export type ListReviewStepCandidatesUseCaseParams = ListReviewStepCandidatesGatewayParams;

export interface IListReviewStepCandidatesErrors {
    notFound: ReviewNotFoundError;
    notAuthorized: WorkflowsNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = IListReviewStepCandidatesErrors[keyof IListReviewStepCandidatesErrors];

/*
 * The people a step of an existing review may be reassigned to. A failure is the failed `Result`:
 * the API's error as a `GatewayError` with its code and data, recognized with `error.is(code)`.
 */
export interface IListReviewStepCandidatesUseCase {
    execute(
        params: ListReviewStepCandidatesUseCaseParams
    ): Promise<Result<StepCandidate[], UseCaseError>>;
}

export const ListReviewStepCandidatesUseCase = createAbstraction<IListReviewStepCandidatesUseCase>(
    "Workflows/ListReviewStepCandidatesUseCase"
);

export namespace ListReviewStepCandidatesUseCase {
    export type Interface = IListReviewStepCandidatesUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<StepCandidate[], UseCaseError>>;
    export type Params = ListReviewStepCandidatesUseCaseParams;
}
