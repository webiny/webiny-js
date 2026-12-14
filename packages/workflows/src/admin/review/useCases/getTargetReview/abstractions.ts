import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { TargetReviewNotFoundError } from "~/admin/domain/review/errors.js";
import type { ReviewTarget } from "~/admin/review/domain/types.js";
import type { ReviewWithFlags } from "~/admin/review/domain/types.js";

export interface IGetTargetReviewErrors {
    targetReviewNotFound: TargetReviewNotFoundError;
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetTargetReviewErrors[keyof IGetTargetReviewErrors];

/*
 * The review of a content revision with the viewer's flags, failing with
 * `Workflows/Review/TargetReviewNotFound` when the revision has none: callers treat that as "no
 * review", not as a failure. A failure is the failed `Result`: the API's error as a `DomainError`
 * with its code and data, recognized with `error.is(code)`.
 */
export interface IGetTargetReviewUseCase {
    execute(params: ReviewTarget): Promise<Result<ReviewWithFlags, UseCaseError>>;
}

export const GetTargetReviewUseCase = createAbstraction<IGetTargetReviewUseCase>(
    "Workflows/GetTargetReviewUseCase"
);

export namespace GetTargetReviewUseCase {
    export type Interface = IGetTargetReviewUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewWithFlags, UseCaseError>>;
    export type Params = ReviewTarget;
}
