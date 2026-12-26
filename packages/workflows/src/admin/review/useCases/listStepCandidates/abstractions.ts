import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { ListStepCandidatesParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { StepCandidate } from "~/admin/review/domain/types.js";

export interface IListStepCandidatesErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListStepCandidatesErrors[keyof IListStepCandidatesErrors];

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
