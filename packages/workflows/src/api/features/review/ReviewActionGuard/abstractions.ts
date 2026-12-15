import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewViewer } from "~/api/domain/review/types.js";
import type { WorkflowsNotAuthenticatedError } from "~/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "~/api/domain/permissions/errors.js";
import type { ReviewNotFoundError } from "~/api/domain/review/errors.js";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";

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
