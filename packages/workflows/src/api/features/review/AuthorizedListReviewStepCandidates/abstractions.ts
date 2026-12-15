import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { StepCandidate } from "~/api/domain/routing/types.js";
import type { WorkflowsNotAuthorizedError } from "~/api/domain/permissions/errors.js";
import type { ListStepCandidatesUseCase } from "~/api/features/routing/ListStepCandidates/index.js";
import type { ReviewActionGuard } from "../ReviewActionGuard/index.js";

export interface AuthorizedListReviewStepCandidatesInput {
    reviewId: string;
    stepId: string;
}

export interface IAuthorizedListReviewStepCandidatesUseCaseErrors {
    guard: ReviewActionGuard.Error;
    notAuthorized: WorkflowsNotAuthorizedError;
    candidates: ListStepCandidatesUseCase.Error;
}

type UseCaseError =
    IAuthorizedListReviewStepCandidatesUseCaseErrors[keyof IAuthorizedListReviewStepCandidatesUseCaseErrors];

export interface IAuthorizedListReviewStepCandidatesUseCase {
    execute(
        input: AuthorizedListReviewStepCandidatesInput
    ): Promise<Result<StepCandidate[], UseCaseError>>;
}

export const AuthorizedListReviewStepCandidatesUseCase =
    createAbstraction<IAuthorizedListReviewStepCandidatesUseCase>(
        "AuthorizedListReviewStepCandidatesUseCase"
    );

export namespace AuthorizedListReviewStepCandidatesUseCase {
    export type Interface = IAuthorizedListReviewStepCandidatesUseCase;
    export type Input = AuthorizedListReviewStepCandidatesInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<StepCandidate[], UseCaseError>>;
}
