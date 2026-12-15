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

export interface CancelWebsiteBuilderPageReviewsForDeleteInput {
    targetId: string;
    targetRevisionId?: string | null;
    action: ReviewActiveOnTrashAction;
}

export interface ICancelWebsiteBuilderPageReviewsForDeleteUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    targetNotFound: ReviewTargetNotFoundError;
    persistence: ReviewPersistenceError;
    list: ListTargetReviewsUseCase.Error;
    cancel: CancelTargetReviewsUseCase.Error;
}

type UseCaseError =
    ICancelWebsiteBuilderPageReviewsForDeleteUseCaseErrors[keyof ICancelWebsiteBuilderPageReviewsForDeleteUseCaseErrors];

export interface ICancelWebsiteBuilderPageReviewsForDeleteUseCase {
    execute(
        input: CancelWebsiteBuilderPageReviewsForDeleteInput
    ): Promise<Result<ReviewData[], UseCaseError>>;
}

export const CancelWebsiteBuilderPageReviewsForDeleteUseCase =
    createAbstraction<ICancelWebsiteBuilderPageReviewsForDeleteUseCase>(
        "CancelWebsiteBuilderPageReviewsForDeleteUseCase"
    );

export namespace CancelWebsiteBuilderPageReviewsForDeleteUseCase {
    export type Interface = ICancelWebsiteBuilderPageReviewsForDeleteUseCase;
    export type Input = CancelWebsiteBuilderPageReviewsForDeleteInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData[], UseCaseError>>;
}
