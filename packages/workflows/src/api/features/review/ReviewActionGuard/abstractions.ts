import { createAbstraction, type Result } from "@webiny/feature/api";
import type { ReviewData, ReviewViewer } from "~/api/domain/review/types.js";
import type {
    WorkflowsNotAuthenticatedError,
    WorkflowsNotAuthorizedError
} from "~/api/domain/permissions/errors.js";
import type { ReviewNotFoundError, ReviewPersistenceError } from "~/api/domain/review/errors.js";

export interface ReviewActionGuardParams {
    reviewId: string;
    action: string;
}

export interface AuthorizedReview {
    review: ReviewData;
    viewer: ReviewViewer;
}

export interface IReviewActionGuardErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    notFound: ReviewNotFoundError;
    persistence: ReviewPersistenceError;
}

type GuardError = IReviewActionGuardErrors[keyof IReviewActionGuardErrors];

export interface IReviewActionGuard {
    authorize(params: ReviewActionGuardParams): Promise<Result<AuthorizedReview, GuardError>>;
}

export const ReviewActionGuard = createAbstraction<IReviewActionGuard>("ReviewActionGuard");

export namespace ReviewActionGuard {
    export type Interface = IReviewActionGuard;
    export type Params = ReviewActionGuardParams;
    export type Authorized = AuthorizedReview;
    export type Error = GuardError;
    export type Return = Promise<Result<AuthorizedReview, GuardError>>;
}
