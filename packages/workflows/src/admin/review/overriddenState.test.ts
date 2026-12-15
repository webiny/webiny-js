// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ReviewListRows } from "~/admin/review/domain/ReviewListRows.js";
import { SystemWorkflow } from "~/shared/review/SystemWorkflow.js";
import { TargetReviewFacts } from "~/admin/review/presentation/targetReview/TargetReviewFacts.js";
import { TargetReviewEditorRules } from "~/admin/review/presentation/targetReview/TargetReviewEditorRules.js";
import { TargetReviewMessage } from "~/admin/review/presentation/targetReview/TargetReviewMessage.js";
import { ReviewStateTag } from "~/admin/review/presentation/targetReview/ReviewStateTag.js";
import { REVIEW_STATE_LABELS } from "~/admin/review/presentation/targetReview/reviewStateLabels.js";
import { TargetReviewViewModel } from "~/admin/review/presentation/targetReview/TargetReviewViewModel.js";
import { ListPublishGate } from "~/admin/review/presentation/listActions/ListPublishGate.js";
import { REVIEW_LIST_STATES } from "~/admin/review/presentation/reviewList/reviewListStates.js";
import { ReviewListRoute } from "~/admin/review/presentation/reviewList/ReviewListRoute.js";
import { ReviewListRowView } from "~/admin/review/presentation/reviewList/ReviewListRowView.js";
import { ReviewDetailsViewModel } from "~/admin/review/presentation/reviewDetails/ReviewDetailsViewModel.js";
import { ReviewDetailsStep } from "~/admin/review/presentation/reviewDetails/ReviewDetailsStep.js";
import { createReview } from "~/admin/review/testing/reviewFixtures.js";
import { createReviewWithFlags } from "~/admin/review/testing/reviewFixtures.js";
import { createStep } from "~/admin/review/testing/createStep.js";
import { ReviewState } from "~/shared/review/ReviewState.js";
import { StepState } from "~/shared/review/StepState.js";

const LABEL = "Force published";

const review = createReview({
    state: "overridden" as ReviewState,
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
        site: "ReviewListRowView.stateLabel",
        actual: () => ReviewListRowView.stateLabel(ReviewState.Overridden),
        expected: LABEL
    },
    {
        site: "ReviewStateTag.forReview",
        actual: () => ReviewStateTag.forReview(ReviewState.Overridden),
        expected: { label: LABEL, variant: "warning-light" }
    },
    {
        site: "ReviewStateTag.forStep",
        actual: () => ReviewStateTag.forStep(StepState.Overridden),
        expected: { label: LABEL, variant: "warning-light" }
    },
    {
        site: "TargetReviewFacts.kind",
        actual: () => TargetReviewFacts.of(review).kind("active"),
        expected: "overridden"
    },
    {
        site: "TargetReviewEditorRules.of",
        actual: () => {
            const rules = TargetReviewEditorRules.of({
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
        site: "ListPublishGate.forRow",
        actual: () =>
            ListPublishGate.forRow({
                workflowStatus: "bound",
                reviewState: ReviewState.Overridden,
                isUnpublished: false
            }),
        expected: null
    },
    {
        site: "ReviewListRows.isSelectable",
        actual: () => ReviewListRows.isSelectable(ReviewState.Overridden),
        expected: true
    },
    {
        site: "REVIEW_LIST_STATES",
        actual: () => REVIEW_LIST_STATES.at(-1),
        expected: { value: "overridden", label: LABEL }
    },
    {
        site: "ReviewListRoute.isFiltered",
        actual: () => ReviewListRoute.isFiltered(false, "overridden"),
        expected: true
    },
    {
        site: "ReviewDetailsStep#attempts",
        actual: () => ReviewDetailsStep.of(review.steps[0]).attempts(false)[0].outcome,
        expected: LABEL
    },
    {
        site: "TargetReviewMessage.of",
        actual: () =>
            TargetReviewMessage.of({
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
        site: "TargetReviewMessage.of names who force published",
        actual: () =>
            TargetReviewMessage.of({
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
        site: "TargetReviewViewModel.build tile",
        actual: () =>
            TargetReviewViewModel.build({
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
        site: "TargetReviewFacts.displayStep",
        actual: () => TargetReviewFacts.of(review).displayStep()?.step.id,
        expected: "legal"
    },
    {
        site: "ReviewDetailsViewModel.expandedStepId",
        actual: () => ReviewDetailsViewModel.expandedStepId(review.steps),
        expected: "legal"
    }
];

describe("overridden review state", () => {
    it.each(OVERRIDDEN_ROWS)("$site", ({ actual, expected }) => {
        expect(actual()).toEqual(expected);
    });
});
