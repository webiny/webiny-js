import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { WorkflowsNotAuthorizedError } from "~/api/domain/permissions/errors.js";
import type { ReassignReviewStepUseCase } from "~/api/features/review/ReassignReviewStep/index.js";
import type { ReviewActionGuard } from "../ReviewActionGuard/index.js";

export interface AuthorizedReassignReviewStepInput {
    reviewId: string;
    stepId: string;
    userId: string;
}

export interface IAuthorizedReassignReviewStepUseCaseErrors {
    guard: ReviewActionGuard.Error;
    notAuthorized: WorkflowsNotAuthorizedError;
    reassign: ReassignReviewStepUseCase.Error;
}

type UseCaseError =
    IAuthorizedReassignReviewStepUseCaseErrors[keyof IAuthorizedReassignReviewStepUseCaseErrors];

export interface IAuthorizedReassignReviewStepUseCase {
    execute(input: AuthorizedReassignReviewStepInput): Promise<Result<ReviewData, UseCaseError>>;
}

export const AuthorizedReassignReviewStepUseCase =
    createAbstraction<IAuthorizedReassignReviewStepUseCase>("AuthorizedReassignReviewStepUseCase");

export namespace AuthorizedReassignReviewStepUseCase {
    export type Interface = IAuthorizedReassignReviewStepUseCase;
    export type Input = AuthorizedReassignReviewStepInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData, UseCaseError>>;
}
