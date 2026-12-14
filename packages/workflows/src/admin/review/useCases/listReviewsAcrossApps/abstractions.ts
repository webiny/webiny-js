import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { ListReviewsAcrossAppsGatewayParams } from "~/admin/review/gateway/params.js";
import type { ReviewListPage } from "~/admin/review/domain/ReviewListPage.js";

export type ListReviewsAcrossAppsUseCaseParams = ListReviewsAcrossAppsGatewayParams;

export interface IListReviewsAcrossAppsErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListReviewsAcrossAppsErrors[keyof IListReviewsAcrossAppsErrors];

/*
 * One page of the reviews of every app (D1), for the dashboard widgets; a missing meta reads as no
 * more items. A failure is the failed `Result`: the API's error as a `DomainError` with its code
 * and data, recognized with `error.is(code)`.
 */
export interface IListReviewsAcrossAppsUseCase {
    execute(
        params: ListReviewsAcrossAppsUseCaseParams
    ): Promise<Result<ReviewListPage, UseCaseError>>;
}

export const ListReviewsAcrossAppsUseCase = createAbstraction<IListReviewsAcrossAppsUseCase>(
    "Workflows/ListReviewsAcrossAppsUseCase"
);

export namespace ListReviewsAcrossAppsUseCase {
    export type Interface = IListReviewsAcrossAppsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewListPage, UseCaseError>>;
    export type Params = ListReviewsAcrossAppsUseCaseParams;
}
