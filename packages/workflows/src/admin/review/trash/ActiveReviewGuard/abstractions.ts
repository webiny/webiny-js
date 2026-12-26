import { createAbstraction } from "@webiny/feature/admin";
import type { BaseError } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { ReviewActiveOnTrashErrorData } from "~/shared/review/errors.js";
import type { WorkflowBlockingReview } from "~/shared/workflow/WorkflowBlockingReview.js";
import type { ReviewActiveOnTrashAction } from "~/shared/review/ReviewActiveOnTrashAction.js";

export type ActiveReviewWarningDialogParams = {
    reviews: WorkflowBlockingReview[];
    action: ReviewActiveOnTrashErrorData["action"];
    run: () => Promise<Result<unknown, BaseError<any>>>;
};

export interface ActiveReviewGuardResultParams<
    TValue,
    TError extends BaseError<any>,
    TCancelled extends BaseError<any>
> {
    action: () => Promise<Result<TValue, TError>>;
    revisionId: string | null;
    cancelled: () => TCancelled;
}

export interface ActiveReviewBulkParams<TItem> {
    items: TItem[];
    getTargetId: (item: TItem) => string;
    run: (batch: TItem[], isRetry: boolean) => Promise<void>;
}

export interface ActiveReviewConfirmBlockingParams {
    reviews: WorkflowBlockingReview[];
    action: ReviewActiveOnTrashAction;
    afterCancel: () => Promise<Result<void, BaseError<any>>>;
}

export interface IActiveReviewGuard {
    runResult<TValue, TError extends BaseError<any>, TCancelled extends BaseError<any>>(
        params: ActiveReviewGuardResultParams<TValue, TError, TCancelled>
    ): Promise<Result<TValue, TError | TCancelled>>;
    runBulk<TItem>(params: ActiveReviewBulkParams<TItem>): Promise<void>;
    confirmBlocking(params: ActiveReviewConfirmBlockingParams): Promise<boolean>;
}

export const ActiveReviewGuard = createAbstraction<IActiveReviewGuard>(
    "Workflows/ActiveReviewGuard"
);

export namespace ActiveReviewGuard {
    export type Interface = IActiveReviewGuard;
    export type ResultParams<
        TValue,
        TError extends BaseError<any>,
        TCancelled extends BaseError<any>
    > = ActiveReviewGuardResultParams<TValue, TError, TCancelled>;
    export type BulkParams<TItem> = ActiveReviewBulkParams<TItem>;
    export type ConfirmBlockingParams = ActiveReviewConfirmBlockingParams;
    export type DialogParams = ActiveReviewWarningDialogParams;
}
