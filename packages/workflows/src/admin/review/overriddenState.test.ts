// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { ReviewState } from "~/admin/review/domain/ReviewState.js";
import type { ReviewStateValue } from "~/admin/review/domain/ReviewState.js";
import { StepState } from "~/admin/review/domain/StepState.js";
import { isEmptyReviewListFilter } from "~/admin/review/domain/isEmptyReviewListFilter.js";
import { isReviewSelectable } from "~/admin/review/domain/isReviewSelectable.js";
import { SystemWorkflow } from "~/admin/review/domain/SystemWorkflow.js";
import { getDisplayStep } from "~/admin/review/presentation/targetReview/getDisplayStep.js";
import { getEditorRules } from "~/admin/review/presentation/targetReview/getEditorRules.js";
import { getReviewKind } from "~/admin/review/presentation/targetReview/getReviewKind.js";
import { getReviewMessage } from "~/admin/review/presentation/targetReview/getReviewMessage.js";
import { getReviewStateTag } from "~/admin/review/presentation/targetReview/getReviewStateTag.js";
import { getStepStateTag } from "~/admin/review/presentation/targetReview/getStepStateTag.js";
import { REVIEW_STATE_LABELS } from "~/admin/review/presentation/targetReview/reviewStateLabels.js";
import { buildTargetReviewViewModel } from "~/admin/review/presentation/targetReview/buildTargetReviewViewModel.js";
import { getRowPublishDisabledReason } from "~/admin/review/presentation/listActions/getRowPublishDisabledReason.js";
import { REVIEW_LIST_STATES } from "~/admin/review/presentation/reviewList/reviewListStates.js";
import { isFilteredReviewList } from "~/admin/review/presentation/reviewList/isFilteredReviewList.js";
import { getListReviewStateLabel } from "~/admin/review/presentation/reviewList/getListReviewStateLabel.js";
import { getAttempts } from "~/admin/review/presentation/reviewDetails/getAttempts.js";
import { getExpandedStepId } from "~/admin/review/presentation/reviewDetails/getExpandedStepId.js";
import { createReview, createReviewWithFlags } from "~/admin/review/testing/reviewFixtures.js";
import { createStep } from "~/admin/review/testing/createStep.js";

const LABEL = "Force published";

const review = createReview({
    state: "overridden" as ReviewStateValue,
    currentStepId: "legal",
    currentStepState: "overridden" as never,
    steps: [
        createStep({
            id: "legal",
            title: "Legal",
            state: "overridden" as never,
            type: "ai",
            startedOn: "2026-10-16T08:00:00.000Z",
            finishedOn: "2026-10-16T08:05:00.000Z"
        }),
        createStep({ id: "later", title: "Later", state: StepState.Pending })
    ]
});

interface OverriddenRow {
    site: string;
    actual: () => unknown;
    expected: unknown;
}

const OVERRIDDEN_ROWS: OverriddenRow[] = [
    {
        site: "REVIEW_STATE_LABELS",
        actual: () => REVIEW_STATE_LABELS[ReviewState.Overridden],
        expected: LABEL
    },
    {
        site: "getListReviewStateLabel",
        actual: () => getListReviewStateLabel(ReviewState.Overridden),
        expected: LABEL
    },
    {
        site: "getReviewStateTag",
        actual: () => getReviewStateTag(ReviewState.Overridden),
        expected: { label: LABEL, variant: "warning-light" }
    },
    {
        site: "getStepStateTag",
        actual: () => getStepStateTag(StepState.Overridden),
        expected: { label: LABEL, variant: "warning-light" }
    },
    {
        site: "getReviewKind",
        actual: () => getReviewKind("active", review),
        expected: "overridden"
    },
    {
        site: "getEditorRules",
        actual: () => {
            const rules = getEditorRules({
                status: "active",
                reviewKind: "overridden",
                isUnpublished: false,
                canForcePublish: false
            });
            return { publish: rules.allowsPublishing, edit: rules.allowsEditing };
        },
        expected: { publish: true, edit: false }
    },
    {
        site: "getRowPublishDisabledReason",
        actual: () =>
            getRowPublishDisabledReason({
                workflowStatus: "bound",
                reviewState: ReviewState.Overridden,
                isUnpublished: false
            }),
        expected: null
    },
    {
        site: "isReviewSelectable",
        actual: () => isReviewSelectable(ReviewState.Overridden),
        expected: true
    },
    {
        site: "REVIEW_LIST_STATES",
        actual: () => REVIEW_LIST_STATES.at(-1),
        expected: { value: "overridden", label: LABEL }
    },
    {
        site: "isEmptyReviewListFilter",
        actual: () => isEmptyReviewListFilter("pool", "overridden"),
        expected: true
    },
    {
        site: "isFilteredReviewList",
        actual: () => isFilteredReviewList(false, "overridden"),
        expected: true
    },
    {
        site: "getAttempts",
        actual: () => getAttempts(review.steps[0], false)[0].outcome,
        expected: LABEL
    },
    {
        site: "getReviewMessage",
        actual: () =>
            getReviewMessage({
                status: "active",
                failureKind: null,
                review,
                flags: null,
                isPublished: true,
                isUnpublished: false,
                isForcePublish: false,
                viewerTeamIds: []
            }).message,
        expected: "Published without an approved review."
    },
    {
        site: "getReviewMessage names who force published",
        actual: () =>
            getReviewMessage({
                status: "active",
                failureKind: null,
                review: createReview({
                    ...review,
                    overriddenBy: {
                        type: "user",
                        id: "u1",
                        displayName: "Ana Anić",
                        identityType: null
                    }
                }),
                flags: null,
                isPublished: true,
                isUnpublished: false,
                isForcePublish: false,
                viewerTeamIds: []
            }).message,
        expected: "Published by Ana Anić without an approved review."
    },
    {
        site: "buildTargetReviewViewModel tile",
        actual: () =>
            buildTargetReviewViewModel({
                status: "active",
                failureKind: null,
                review: createReviewWithFlags(review),
                canRequest: false,
                isPublished: true,
                isUnpublished: false,
                canForcePublish: false,
                viewerTeamIds: [],
                namespace: "cms.article",
                targetRevisionId: "entry-1#0001",
                busy: false,
                openAction: null,
                contentNotice: null,
                requestBlockReason: null
            }).tile,
        expected: "check_circle"
    },
    {
        site: "SystemWorkflow.fromReview",
        actual: () => {
            const value = SystemWorkflow.fromReview(review);
            return { reviewState: value?.reviewState, stepState: value?.stepState };
        },
        expected: { reviewState: "overridden", stepState: "overridden" }
    },
    {
        site: "getDisplayStep",
        actual: () => getDisplayStep(review)?.step.id,
        expected: "legal"
    },
    {
        site: "getExpandedStepId",
        actual: () => getExpandedStepId(review.steps),
        expected: "legal"
    }
];

describe("overridden review state", () => {
    it.each(OVERRIDDEN_ROWS)("$site", ({ actual, expected }) => {
        expect(actual()).toEqual(expected);
    });
});
