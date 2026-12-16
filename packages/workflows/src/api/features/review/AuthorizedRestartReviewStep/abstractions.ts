import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { WorkflowsNotAuthorizedError } from "~/api/domain/permissions/errors.js";
import type { RestartReviewStepUseCase } from "~/api/features/review/RestartReviewStep/index.js";
import type { ReviewActionGuard } from "../ReviewActionGuard/index.js";

export interface AuthorizedRestartReviewStepInput {
    reviewId: string;
    stepId: string;
}

export interface IAuthorizedRestartReviewStepUseCaseErrors {
    guard: ReviewActionGuard.Error;
    notAuthorized: WorkflowsNotAuthorizedError;
    restart: RestartReviewStepUseCase.Error;
}

type UseCaseError =
    IAuthorizedRestartReviewStepUseCaseErrors[keyof IAuthorizedRestartReviewStepUseCaseErrors];

export interface IAuthorizedRestartReviewStepUseCase {
    execute(input: AuthorizedRestartReviewStepInput): Promise<Result<ReviewData, UseCaseError>>;
}

export const AuthorizedRestartReviewStepUseCase =
    createAbstraction<IAuthorizedRestartReviewStepUseCase>("AuthorizedRestartReviewStepUseCase");

export namespace AuthorizedRestartReviewStepUseCase {
    export type Interface = IAuthorizedRestartReviewStepUseCase;
    export type Input = AuthorizedRestartReviewStepInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData, UseCaseError>>;
}
