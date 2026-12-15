import { MOVE_BLOCKED_IN_REVIEW } from "./moveBlockedInReview.js";
import type { TargetReviewKind } from "./abstractions.js";
import type { TargetReviewStatus } from "./abstractions.js";

export interface EditorRulesParams {
    status: TargetReviewStatus;
    reviewKind: TargetReviewKind;
    // The revision was published before and is not published now (R226, Q19).
    isUnpublished: boolean;
    // The user is on the publishing override list for the target's namespace.
    canForcePublish: boolean;
}

export interface EditorRules {
    allowsEditing: boolean;
    allowsPublishing: boolean;
    // Publishing is allowed only because the user may force publish a blocked review.
    isForcePublish: boolean;
    // `allowsPublishing && !isForcePublish`: a listed user never schedules a blocked entry.
    allowsScheduling: boolean;
    publishDisabledReason: string | null;
    moveDisabledReason: string | null;
}

export class TargetReviewEditorRules {
    private static readonly CHECKING = "Checking review status…";

    private static readonly FAILED =
        "The review status could not be loaded. Try again from the review bar.";

    private static readonly NEEDS_REVIEW =
        "Publishing needs an approved review. Request a review first.";

    private static readonly REJECTED =
        "This revision was rejected. Create a new revision to fix it, then request a new review.";

    private static readonly IN_REVIEW =
        "This revision is in review. Publishing is allowed once every step approves.";

    /*
     * Who may edit, publish and move (R226, D79, D80, D85, D121). Unknown status locks everything
     * (QBZ-1); no active review (including a cancelled one) unlocks editing (D75). A revision with no
     * review that was published before and is unpublished now may publish again (Q19: it was reviewed
     * before it was published). A listed user (`canForcePublish`) publishes a review that would block
     * (none, rejected, in progress) by force; scheduling is never offered then. Switches on `status`,
     * `reviewKind`, `isUnpublished` and `canForcePublish` only. Pure.
     */
    static of(params: EditorRulesParams): EditorRules {
        const { status, reviewKind, isUnpublished, canForcePublish } = params;

        if (status === "loading") {
            return TargetReviewEditorRules.locked(
                TargetReviewEditorRules.CHECKING,
                TargetReviewEditorRules.CHECKING
            );
        }

        if (status === "failed") {
            return TargetReviewEditorRules.locked(
                TargetReviewEditorRules.FAILED,
                TargetReviewEditorRules.FAILED
            );
        }

        if (status === "noWorkflow" || (reviewKind === "none" && isUnpublished)) {
            return TargetReviewEditorRules.publishable(true);
        }

        if (reviewKind === "approved" || reviewKind === "overridden") {
            return TargetReviewEditorRules.publishable(false);
        }

        if (reviewKind === "none") {
            if (canForcePublish) {
                return TargetReviewEditorRules.forcePublishable(true, null);
            }
            return {
                allowsEditing: true,
                allowsPublishing: false,
                isForcePublish: false,
                allowsScheduling: false,
                publishDisabledReason: TargetReviewEditorRules.NEEDS_REVIEW,
                moveDisabledReason: null
            };
        }

        if (reviewKind === "rejected") {
            if (canForcePublish) {
                return TargetReviewEditorRules.forcePublishable(false, null);
            }
            return {
                allowsEditing: false,
                allowsPublishing: false,
                isForcePublish: false,
                allowsScheduling: false,
                publishDisabledReason: TargetReviewEditorRules.REJECTED,
                moveDisabledReason: null
            };
        }

        if (canForcePublish) {
            return TargetReviewEditorRules.forcePublishable(false, MOVE_BLOCKED_IN_REVIEW);
        }
        return {
            allowsEditing: false,
            allowsPublishing: false,
            isForcePublish: false,
            allowsScheduling: false,
            publishDisabledReason: TargetReviewEditorRules.IN_REVIEW,
            moveDisabledReason: MOVE_BLOCKED_IN_REVIEW
        };
    }

    private static locked(publishReason: string, moveReason: string): EditorRules {
        return {
            allowsEditing: false,
            allowsPublishing: false,
            isForcePublish: false,
            allowsScheduling: false,
            publishDisabledReason: publishReason,
            moveDisabledReason: moveReason
        };
    }

    // Publishing is allowed as it is: editing stays open only when no review locks the revision.
    private static publishable(allowsEditing: boolean): EditorRules {
        return {
            allowsEditing,
            allowsPublishing: true,
            isForcePublish: false,
            allowsScheduling: true,
            publishDisabledReason: null,
            moveDisabledReason: null
        };
    }

    private static forcePublishable(
        allowsEditing: boolean,
        moveReason: string | null
    ): EditorRules {
        return {
            allowsEditing,
            allowsPublishing: true,
            isForcePublish: true,
            allowsScheduling: false,
            publishDisabledReason: null,
            moveDisabledReason: moveReason
        };
    }
}
