import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { WorkflowPersistenceError } from "@webiny/workflows/api/domain/workflow/errors.js";
import type { ReviewPersistenceError } from "@webiny/workflows/api/domain/review/errors.js";
import type { ReviewValidationError } from "@webiny/workflows/api/domain/review/errors.js";
import type { WorkflowsNotAuthenticatedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowBlockingReview } from "@webiny/workflows/shared/workflow/WorkflowBlockingReview.js";

export const BLOCKING_REVIEWS_MAX_IDS = 200;

export interface ListCmsEntryBlockingReviewsInput {
    modelId: string;
    entryIds: string[];
}

export interface IListCmsEntryBlockingReviewsUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    validation: ReviewValidationError;
    persistence: ReviewPersistenceError;
    bindingPersistence: WorkflowPersistenceError;
}

type UseCaseError =
    IListCmsEntryBlockingReviewsUseCaseErrors[keyof IListCmsEntryBlockingReviewsUseCaseErrors];

export interface IListCmsEntryBlockingReviewsUseCase {
    execute(
        input: ListCmsEntryBlockingReviewsInput
    ): Promise<Result<WorkflowBlockingReview[], UseCaseError>>;
}

export const ListCmsEntryBlockingReviewsUseCase =
    createAbstraction<IListCmsEntryBlockingReviewsUseCase>("ListCmsEntryBlockingReviewsUseCase");

export namespace ListCmsEntryBlockingReviewsUseCase {
    export type Interface = IListCmsEntryBlockingReviewsUseCase;
    export type Input = ListCmsEntryBlockingReviewsInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<WorkflowBlockingReview[], UseCaseError>>;
}
