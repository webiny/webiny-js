import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { ListBlockingReviewsParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { WorkflowBlockingReview } from "~/shared/workflow/WorkflowBlockingReview.js";

export interface IListBlockingReviewsErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListBlockingReviewsErrors[keyof IListBlockingReviewsErrors];

export interface IListBlockingReviewsUseCase {
    execute(
        params: ListBlockingReviewsParams
    ): Promise<Result<WorkflowBlockingReview[], UseCaseError>>;
}

export const ListBlockingReviewsUseCase = createAbstraction<IListBlockingReviewsUseCase>(
    "Workflows/ListBlockingReviewsUseCase"
);

export namespace ListBlockingReviewsUseCase {
    export type Interface = IListBlockingReviewsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<WorkflowBlockingReview[], UseCaseError>>;
    export type Params = ListBlockingReviewsParams;
}
