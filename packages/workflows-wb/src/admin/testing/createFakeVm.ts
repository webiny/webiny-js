import type { TargetReviewKind } from "@webiny/workflows/admin/review/presentation/targetReview/abstractions.js";
import type { TargetReviewPresenter } from "@webiny/workflows/admin/review/presentation/targetReview/abstractions.js";
import type { TargetReviewStatus } from "@webiny/workflows/admin/review/presentation/targetReview/abstractions.js";
import { TargetReviewEditorRules } from "@webiny/workflows/admin/review/presentation/targetReview/TargetReviewEditorRules.js";
import { createTargetReviewViewModel } from "@webiny/workflows/admin/review/testing/createTargetReviewViewModel.js";

export type FakeReviewKind =
    | "loading"
    | "failed"
    | "noWorkflow"
    | "none"
    | "inProgress"
    | "approved"
    | "overridden"
    | "rejected";

interface FakeReviewState {
    status: TargetReviewStatus;
    reviewKind: TargetReviewKind;
}

const FAKE_REVIEW_STATES: Record<FakeReviewKind, FakeReviewState> = {
    loading: { status: "loading", reviewKind: "none" },
    failed: { status: "failed", reviewKind: "none" },
    noWorkflow: { status: "noWorkflow", reviewKind: "none" },
    none: { status: "none", reviewKind: "none" },
    inProgress: { status: "active", reviewKind: "inProgress" },
    approved: { status: "active", reviewKind: "approved" },
    overridden: { status: "active", reviewKind: "overridden" },
    rejected: { status: "active", reviewKind: "rejected" }
};

export const createFakeVm = (
    kind: FakeReviewKind,
    isUnpublished: boolean = false,
    canForcePublish: boolean = false
): TargetReviewPresenter.ViewModel => {
    const { status, reviewKind } = FAKE_REVIEW_STATES[kind];
    const rules = TargetReviewEditorRules.of({
        status,
        reviewKind,
        isUnpublished,
        canForcePublish
    });

    return createTargetReviewViewModel({
        status,
        reviewKind,
        allowsEditing: rules.allowsEditing,
        allowsPublishing: rules.allowsPublishing,
        isForcePublish: rules.isForcePublish,
        allowsScheduling: rules.allowsScheduling,
        publishDisabledReason: rules.publishDisabledReason,
        moveDisabledReason: rules.moveDisabledReason
    });
};
