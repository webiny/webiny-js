import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowsNotAuthorizedError } from "~/domain/permissions/errors.js";
import type { CancelForDeleteParams } from "~/review/appGateway/IReviewAppGateway.js";
import type { Review } from "~/review/domain/types.js";

export interface ICancelReviewsForDeleteErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = ICancelReviewsForDeleteErrors[keyof ICancelReviewsForDeleteErrors];

/*
 * Cancels the reviews in progress of a target that is about to be trashed or deleted (R265);
 * `targetRevisionId: null` cancels every revision's review. A failure is the failed `Result`: the
 * API's error as a `GatewayError` with its code and data, recognized with `error.is(code)`.
 */
export interface ICancelReviewsForDeleteUseCase {
    execute(params: CancelForDeleteParams): Promise<Result<Review[], UseCaseError>>;
}

export const CancelReviewsForDeleteUseCase = createAbstraction<ICancelReviewsForDeleteUseCase>(
    "Workflows/CancelReviewsForDeleteUseCase"
);

export namespace CancelReviewsForDeleteUseCase {
    export type Interface = ICancelReviewsForDeleteUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Review[], UseCaseError>>;
    export type Params = CancelForDeleteParams;
}
