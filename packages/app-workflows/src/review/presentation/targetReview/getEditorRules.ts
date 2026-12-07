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

const CHECKING = "Checking review status…";
const FAILED = "The review status could not be loaded. Try again from the review bar.";
const NEEDS_REVIEW = "Publishing needs an approved review. Request a review first.";
const REJECTED =
    "This revision was rejected. Create a new revision to fix it, then request a new review.";
const IN_REVIEW = "This revision is in review. Publishing is allowed once every step approves.";

const locked = (publishReason: string, moveReason: string): EditorRules => ({
    allowsEditing: false,
    allowsPublishing: false,
    isForcePublish: false,
    allowsScheduling: false,
    publishDisabledReason: publishReason,
    moveDisabledReason: moveReason
});

// Publishing is allowed as it is: editing stays open only when no review locks the revision.
const publishable = (allowsEditing: boolean): EditorRules => ({
    allowsEditing,
    allowsPublishing: true,
    isForcePublish: false,
    allowsScheduling: true,
    publishDisabledReason: null,
    moveDisabledReason: null
});

const forcePublishable = (allowsEditing: boolean, moveReason: string | null): EditorRules => ({
    allowsEditing,
    allowsPublishing: true,
    isForcePublish: true,
    allowsScheduling: false,
    publishDisabledReason: null,
    moveDisabledReason: moveReason
});

/*
 * Who may edit, publish and move (R226, D79, D80, D85, D121). Unknown status locks everything
 * (QBZ-1); no active review (including a cancelled one) unlocks editing (D75). A revision with no
 * review that was published before and is unpublished now may publish again (Q19: it was reviewed
 * before it was published). A listed user (`canForcePublish`) publishes a review that would block
 * (none, rejected, in progress) by force; scheduling is never offered then. Switches on `status`,
 * `reviewKind`, `isUnpublished` and `canForcePublish` only. Pure.
 */
export const getEditorRules = (params: EditorRulesParams): EditorRules => {
    const { status, reviewKind, isUnpublished, canForcePublish } = params;

    if (status === "loading") {
        return locked(CHECKING, CHECKING);
    }

    if (status === "failed") {
        return locked(FAILED, FAILED);
    }

    if (status === "noWorkflow" || (reviewKind === "none" && isUnpublished)) {
        return publishable(true);
    }

    if (reviewKind === "approved" || reviewKind === "overridden") {
        return publishable(false);
    }

    if (reviewKind === "none") {
        if (canForcePublish) {
            return forcePublishable(true, null);
        }
        return {
            allowsEditing: true,
            allowsPublishing: false,
            isForcePublish: false,
            allowsScheduling: false,
            publishDisabledReason: NEEDS_REVIEW,
            moveDisabledReason: null
        };
    }

    if (reviewKind === "rejected") {
        if (canForcePublish) {
            return forcePublishable(false, null);
        }
        return {
            allowsEditing: false,
            allowsPublishing: false,
            isForcePublish: false,
            allowsScheduling: false,
            publishDisabledReason: REJECTED,
            moveDisabledReason: null
        };
    }

    if (canForcePublish) {
        return forcePublishable(false, MOVE_BLOCKED_IN_REVIEW);
    }
    return {
        allowsEditing: false,
        allowsPublishing: false,
        isForcePublish: false,
        allowsScheduling: false,
        publishDisabledReason: IN_REVIEW,
        moveDisabledReason: MOVE_BLOCKED_IN_REVIEW
    };
};
