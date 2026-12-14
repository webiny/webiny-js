import { Result } from "@webiny/feature/admin";
import type { BaseError } from "@webiny/feature/admin";
import { Confirmation } from "@webiny/app-admin/features/confirmation/abstractions.js";
import { Notifications } from "@webiny/app-admin/features/notifications/abstractions.js";
import { ActiveReviewBlockCollector } from "../ActiveReviewBlockCollector/abstractions.js";
import { ActiveReviewGuard as Abstraction } from "./abstractions.js";
import type { ActiveReviewBulkParams } from "./abstractions.js";
import type { ActiveReviewConfirmBlockingParams } from "./abstractions.js";
import type { ActiveReviewGuardResultParams } from "./abstractions.js";
import type { ActiveReviewWarningDialogParams } from "./abstractions.js";
import { ACTIVE_REVIEW_WARNING_DIALOG } from "../constants.js";
import { distinctReviewTargets } from "../distinctReviewTargets.js";
import { mergeBlockingReviews } from "../mergeBlockingReviews.js";
import { parseActiveReviewOnTrash } from "../parseActiveReviewOnTrash.js";
import { REVIEW_TOAST_DURATION } from "~/admin/review/toasts/constants.js";
import { REVIEW_TOAST_POSITION } from "~/admin/review/toasts/constants.js";
import { CancelReviewsForDeleteUseCase } from "~/admin/review/useCases/cancelReviewsForDelete/abstractions.js";
import type { ReviewActiveOnTrashErrorData } from "~/shared/review/errors.js";
import type { WorkflowBlockingReview } from "~/shared/workflow/WorkflowBlockingReview.js";
import type { ReviewActiveOnTrashAction } from "~/shared/review/ReviewActiveOnTrashAction.js";

/*
 * The warning dialog runs the confirm's work itself (its `run` param, a `Result`): a failed run
 * shows its error in the open dialog, and the dialog confirms only after a successful run. So
 * `Confirmation.confirm` resolves only on a successful confirm or on cancel (`false`).
 */
class ActiveReviewGuardImpl implements Abstraction.Interface {
    constructor(
        private cancelReviewsForDeleteUseCase: CancelReviewsForDeleteUseCase.Interface,
        private confirmation: Confirmation.Interface,
        private collector: ActiveReviewBlockCollector.Interface,
        private notifications: Notifications.Interface
    ) {}

    async runResult<TValue, TError extends BaseError<any>, TCancelled extends BaseError<any>>(
        params: ActiveReviewGuardResultParams<TValue, TError, TCancelled>
    ): Promise<Result<TValue, TError | TCancelled>> {
        const { action, revisionId, cancelled } = params;

        const result = await action();
        if (result.isOk()) {
            return result;
        }

        const data = parseActiveReviewOnTrash(result.error);
        if (!data) {
            return result;
        }

        if (this.collector.collects(data)) {
            // An active bulk run owns this target: record it for `runBulk` and report "not done".
            this.collector.add(data);
            return Result.fail(cancelled());
        }

        // On confirm each distinct target is cancelled and the action repeated once.
        const targets = distinctReviewTargets(data.reviews);
        const confirmed = await this.confirmWarning<TValue>({
            reviews: data.reviews,
            action: data.action,
            run: async (): Promise<Result<TValue, BaseError<any>>> => {
                const cancel = await this.cancelTargets(targets, revisionId, data.action);
                if (cancel.isFail()) {
                    return Result.fail(cancel.error);
                }

                return action();
            }
        });

        if (!confirmed) {
            return Result.fail(cancelled());
        }

        return Result.ok(confirmed.value);
    }

    /*
     * Opens the warning with `run` as its confirm's work. Resolves with the value of the run that
     * succeeded, or `false` when the warning is dismissed.
     */
    private async confirmWarning<TValue>(params: {
        reviews: WorkflowBlockingReview[];
        action: ReviewActiveOnTrashAction;
        run: () => Promise<Result<TValue, BaseError<any>>>;
    }): Promise<{ value: TValue } | false> {
        const { reviews, action, run } = params;

        let done: { value: TValue } | null = null;
        const dialogParams: ActiveReviewWarningDialogParams = {
            reviews,
            action,
            run: async () => {
                const result = await run();
                if (result.isOk()) {
                    done = { value: result.value };
                }
                return result;
            }
        };

        const confirmed = await this.confirmation.confirm<void, ActiveReviewWarningDialogParams>(
            ACTIVE_REVIEW_WARNING_DIALOG,
            dialogParams
        );

        if (confirmed === false || !done) {
            return false;
        }

        return done;
    }

    /*
     * Cancels the reviews of each distinct target; stops at the first failed cancel.
     */
    private async cancelTargets(
        targets: ReturnType<typeof distinctReviewTargets>,
        targetRevisionId: string | null,
        action: ReviewActiveOnTrashAction
    ): Promise<Result<void, CancelReviewsForDeleteUseCase.Error>> {
        for (const target of targets) {
            const result = await this.cancelReviewsForDeleteUseCase.execute({
                namespace: target.model,
                targetId: target.targetId,
                targetRevisionId,
                action
            });
            if (result.isFail()) {
                return Result.fail(result.error);
            }
        }

        return Result.ok();
    }

    async runBulk<TItem>(params: ActiveReviewBulkParams<TItem>): Promise<void> {
        const { items, getTargetId, run } = params;

        const targetIds = items.map(getTargetId);
        const runId = this.collector.begin(targetIds);
        let collected: ReviewActiveOnTrashErrorData[] = [];

        try {
            await run(items, false);
        } finally {
            this.collector.end(runId);
            collected = this.collector.drain(runId);
        }

        if (collected.length === 0) {
            return;
        }

        const reviews = mergeBlockingReviews(collected);
        const action = collected[0].action;
        const blockedIds = reviews.map(review => review.targetId);
        const blockedTargetIds = new Set(blockedIds);
        const retryItems = items.filter(item => {
            const targetId = getTargetId(item);
            return blockedTargetIds.has(targetId);
        });
        const retryTargetIds = retryItems.map(getTargetId);
        const refused = retryItems.length;
        const done = items.length - refused;
        this.notifications.warning({
            title: `${done} of ${items.length} items done. ${refused} still need your confirmation.`,
            position: REVIEW_TOAST_POSITION,
            duration: REVIEW_TOAST_DURATION,
            dismissible: true
        });
        const afterCancel = async (): Promise<Result<void, BaseError<any>>> => {
            const retryRunId = this.collector.begin(retryTargetIds);
            try {
                await run(retryItems, true);
            } finally {
                this.collector.end(retryRunId);
                this.collector.drain(retryRunId);
            }
            return Result.ok();
        };

        await this.confirmBlocking({ reviews, action, afterCancel });
    }

    async confirmBlocking(params: ActiveReviewConfirmBlockingParams): Promise<boolean> {
        const { reviews, action, afterCancel } = params;

        const targets = distinctReviewTargets(reviews);
        const confirmed = await this.confirmWarning<void>({
            reviews,
            action,
            run: async (): Promise<Result<void, BaseError<any>>> => {
                const cancel = await this.cancelTargets(targets, null, action);
                if (cancel.isFail()) {
                    return Result.fail(cancel.error);
                }

                return afterCancel();
            }
        });

        return confirmed !== false;
    }
}

export const ActiveReviewGuard = Abstraction.createImplementation({
    implementation: ActiveReviewGuardImpl,
    dependencies: [
        CancelReviewsForDeleteUseCase,
        Confirmation,
        ActiveReviewBlockCollector,
        Notifications
    ]
});
