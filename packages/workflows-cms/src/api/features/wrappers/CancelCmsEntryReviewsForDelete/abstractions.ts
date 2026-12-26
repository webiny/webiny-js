import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewData } from "@webiny/workflows/api/domain/review/types.js";
import type { ReviewPersistenceError } from "@webiny/workflows/api/domain/review/errors.js";
import type { ReviewTargetNotFoundError } from "@webiny/workflows/api/domain/review/errors.js";
import type { WorkflowsNotAuthenticatedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { ListTargetReviewsUseCase } from "@webiny/workflows/api/features/review/ListTargetReviews/index.js";
import type { CancelTargetReviewsUseCase } from "@webiny/workflows/api/features/review/CancelTargetReviews/index.js";
import type { ReviewActiveOnTrashAction } from "@webiny/workflows/shared/review/ReviewActiveOnTrashAction.js";

export interface CancelCmsEntryReviewsForDeleteInput {
    model: string;
    targetId: string;
    targetRevisionId?: string | null;
    action: ReviewActiveOnTrashAction;
}

export interface ICancelCmsEntryReviewsForDeleteUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    targetNotFound: ReviewTargetNotFoundError;
    persistence: ReviewPersistenceError;
    list: ListTargetReviewsUseCase.Error;
    cancel: CancelTargetReviewsUseCase.Error;
}

type UseCaseError =
    ICancelCmsEntryReviewsForDeleteUseCaseErrors[keyof ICancelCmsEntryReviewsForDeleteUseCaseErrors];

export interface ICancelCmsEntryReviewsForDeleteUseCase {
    execute(
        input: CancelCmsEntryReviewsForDeleteInput
    ): Promise<Result<ReviewData[], UseCaseError>>;
}

export const CancelCmsEntryReviewsForDeleteUseCase =
    createAbstraction<ICancelCmsEntryReviewsForDeleteUseCase>(
        "CancelCmsEntryReviewsForDeleteUseCase"
    );

export namespace CancelCmsEntryReviewsForDeleteUseCase {
    export type Interface = ICancelCmsEntryReviewsForDeleteUseCase;
    export type Input = CancelCmsEntryReviewsForDeleteInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData[], UseCaseError>>;
}
