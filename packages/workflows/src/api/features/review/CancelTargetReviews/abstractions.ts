import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { Actor } from "~/api/domain/review/types.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { CancelReviewUseCase } from "../CancelReview/abstractions.js";

export interface CancelTargetReviewsInput {
    reviews: ReviewData[];
    actor: Actor;
    reason: string;
}

export interface ICancelTargetReviewsUseCaseErrors {
    cancel: CancelReviewUseCase.Error;
}

type UseCaseError = ICancelTargetReviewsUseCaseErrors[keyof ICancelTargetReviewsUseCaseErrors];

export interface ICancelTargetReviewsUseCase {
    execute(input: CancelTargetReviewsInput): Promise<Result<ReviewData[], UseCaseError>>;
}

export const CancelTargetReviewsUseCase = createAbstraction<ICancelTargetReviewsUseCase>(
    "CancelTargetReviewsUseCase"
);

export namespace CancelTargetReviewsUseCase {
    export type Interface = ICancelTargetReviewsUseCase;
    export type Input = CancelTargetReviewsInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData[], UseCaseError>>;
}
