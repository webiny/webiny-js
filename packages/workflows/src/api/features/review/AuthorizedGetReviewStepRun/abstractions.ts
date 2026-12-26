import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewStepRunInfo } from "~/api/domain/review/ReviewStepRunInfo.js";
import type { WorkflowsNotAuthorizedError } from "~/api/domain/permissions/errors.js";
import type { GetReviewStepRunUseCase } from "~/api/features/stepRun/GetReviewStepRun/index.js";
import type { ReviewActionGuard } from "../ReviewActionGuard/index.js";

export interface AuthorizedGetReviewStepRunInput {
    reviewId: string;
    stepId: string;
    taskId: string;
}

export interface IAuthorizedGetReviewStepRunUseCaseErrors {
    guard: ReviewActionGuard.Error;
    notAuthorized: WorkflowsNotAuthorizedError;
    stepRun: GetReviewStepRunUseCase.Error;
}

type UseCaseError =
    IAuthorizedGetReviewStepRunUseCaseErrors[keyof IAuthorizedGetReviewStepRunUseCaseErrors];

export interface IAuthorizedGetReviewStepRunUseCase {
    execute(
        input: AuthorizedGetReviewStepRunInput
    ): Promise<Result<ReviewStepRunInfo | null, UseCaseError>>;
}

export const AuthorizedGetReviewStepRunUseCase =
    createAbstraction<IAuthorizedGetReviewStepRunUseCase>("AuthorizedGetReviewStepRunUseCase");

export namespace AuthorizedGetReviewStepRunUseCase {
    export type Interface = IAuthorizedGetReviewStepRunUseCase;
    export type Input = AuthorizedGetReviewStepRunInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewStepRunInfo | null, UseCaseError>>;
}
