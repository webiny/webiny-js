import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowsNotAuthorizedError } from "~/domain/permissions/errors.js";
import type { ListStepCandidatesParams } from "~/review/appGateway/IReviewAppGateway.js";
import type { StepCandidate } from "~/review/domain/types.js";

export interface IListStepCandidatesErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = IListStepCandidatesErrors[keyof IListStepCandidatesErrors];

/*
 * The people who may review a step of a workflow for a content revision, before the review exists.
 * A failure is the failed `Result`: the API's error as a `GatewayError` with its code and data,
 * recognized with `error.is(code)`.
 */
export interface IListStepCandidatesUseCase {
    execute(params: ListStepCandidatesParams): Promise<Result<StepCandidate[], UseCaseError>>;
}

export const ListStepCandidatesUseCase = createAbstraction<IListStepCandidatesUseCase>(
    "Workflows/ListStepCandidatesUseCase"
);

export namespace ListStepCandidatesUseCase {
    export type Interface = IListStepCandidatesUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<StepCandidate[], UseCaseError>>;
    export type Params = ListStepCandidatesParams;
}
