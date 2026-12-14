import { createAbstraction } from "@webiny/feature/admin";
import type { BaseError } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { ReviewActiveOnTrashErrorData } from "~/shared/review/errors.js";
import type { WorkflowBlockingReview } from "~/shared/workflow/WorkflowBlockingReview.js";
import type { ReviewActiveOnTrashAction } from "~/shared/review/ReviewActiveOnTrashAction.js";

/*
 * Params of the warning dialog, handed over by the guard. A type alias on purpose:
 * `Confirmation.confirm` and `useNamedConfirmationDialog` constrain params to
 * `Record<string, unknown>`, which an interface does not satisfy.
 */
export type ActiveReviewWarningDialogParams = {
    reviews: WorkflowBlockingReview[];
    action: ReviewActiveOnTrashErrorData["action"];
    /*
     * The confirm's work (cancel the reviews, then repeat the action). The dialog closes and
     * confirms only when it succeeds; a failed `Result` shows its error in the open dialog.
     */
    run: () => Promise<Result<unknown, BaseError<any>>>;
};

// The guard cancels through its injected use case, routed by each review's namespace (R352, R353).
export interface ActiveReviewGuardResultParams<
    TValue,
    TError extends BaseError<any>,
    TCancelled extends BaseError<any>
> {
    /*
     * A use case that reports the server refusal as its failed `Result`.
     */
    action: () => Promise<Result<TValue, TError>>;
    /*
     * The revision id of a single-revision delete, `null` for a trash or a whole-entry delete.
     */
    revisionId: string | null;
    /*
     * The error the `Result` fails with when the warning is dismissed or an active bulk run owns
     * the refused target.
     */
    cancelled: () => TCancelled;
}

export interface ActiveReviewBulkParams<TItem> {
    items: TItem[];
    /*
     * The entry id (CMS) or page id (WB); equal to `WorkflowBlockingReview.targetId`.
     */
    getTargetId: (item: TItem) => string;
    /*
     * Runs the presenter's series for a batch; `isRetry` is true for the second run.
     */
    run: (batch: TItem[], isRetry: boolean) => Promise<void>;
}

export interface ActiveReviewConfirmBlockingParams {
    reviews: WorkflowBlockingReview[];
    action: ReviewActiveOnTrashAction;
    /*
     * Runs inside the dialog's confirm, after every distinct target was cancelled. A failed
     * `Result` shows its error in the open dialog.
     */
    afterCancel: () => Promise<Result<void, BaseError<any>>>;
}

export interface IActiveReviewGuard {
    /*
     * Runs a use case that returns a `Result`. On the server refusal (its failed `Result` with
     * `Workflows/Review/ActiveReviewOnTrash`) it opens the warning, cancels on confirm and repeats
     * the action once; any other failure is returned unchanged. A dismissed warning, or a refusal
     * an active bulk run owns (recorded for `runBulk`), fails with `cancelled()`. A failed cancel
     * or repeat shows its error in the open warning, which stays open for a retry or a dismiss.
     */
    runResult<TValue, TError extends BaseError<any>, TCancelled extends BaseError<any>>(
        params: ActiveReviewGuardResultParams<TValue, TError, TCancelled>
    ): Promise<Result<TValue, TError | TCancelled>>;
    /*
     * Runs a bulk series, collects the refusals of its own targets, warns once and retries only
     * the blocked items. Resolves after the warning flow has ended.
     */
    runBulk<TItem>(params: ActiveReviewBulkParams<TItem>): Promise<void>;
    /*
     * Opens the warning for reviews that are already known to block (a pre-check). On confirm it
     * cancels each distinct target (no revision) and runs `afterCancel`; it resolves `true` when
     * confirmed and done, `false` when the dialog is dismissed. A failed cancel or `afterCancel`
     * shows its error in the open dialog, which stays open for a retry or a dismiss.
     */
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
