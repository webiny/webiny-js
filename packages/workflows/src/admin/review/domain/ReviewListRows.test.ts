// @vitest-environment jsdom
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { ReviewListRows } from "./ReviewListRows.js";
import { createActorDto } from "~/admin/review/testing/reviewFixtures.js";
import { createReviewDto } from "~/admin/review/testing/reviewFixtures.js";
import { createReviewWithFlagsDto } from "~/admin/review/testing/reviewFixtures.js";
import { createStepDto } from "~/admin/review/testing/reviewFixtures.js";
import { createViewerFlagsDto } from "~/admin/review/testing/reviewFixtures.js";
import { T3 } from "~/admin/review/testing/reviewFixtures.js";
import { ReviewDtoMapper } from "~/admin/review/gateway/ReviewDtoMapper.js";
import { ReviewState } from "~/shared/review/ReviewState.js";
import { StepState } from "~/shared/review/StepState.js";

describe("ReviewListRows.fromReview", () => {
    it("maps a review without a step owner to an app-neutral row", () => {
        const item = ReviewDtoMapper.reviewWithFlags(
            createReviewWithFlagsDto({
                flags: createViewerFlagsDto({ canStart: true, canCancel: true })
            })
        );

        const row = ReviewListRows.fromReview(item);

        expect(row).toEqual({
            namespace: "cms.article",
            reviewId: "review-1",
            targetId: "entry-1",
            targetRevisionId: "entry-1#0001",
            title: "Launch article",
            reviewState: ReviewState.InProgress,
            stepId: "step-2",
            stepTitle: "Editorial check",
            stepColor: "#2f80ed",
            stepState: StepState.Awaiting,
            owner: null,
            requester: {
                type: "user",
                id: "user-2",
                displayName: "Grace Hopper",
                identityType: "admin"
            },
            lastChangedOn: T3,
            contentTypeId: "article",
            contentTypeName: "Article",
            flags: {
                canStart: true,
                canTakeOver: false,
                canApprove: false,
                canReject: false,
                canCancel: true,
                canReassign: false,
                canRestart: false
            }
        });
    });

    it("carries the current step owner", () => {
        const item = ReviewDtoMapper.reviewWithFlags(
            createReviewWithFlagsDto({
                review: createReviewDto({
                    currentStepId: "step-1",
                    currentStepState: "inReview",
                    steps: [
                        createStepDto({
                            id: "step-1",
                            title: "Draft check",
                            state: "inReview",
                            owner: createActorDto({ id: "user-7", displayName: "Edsger Dijkstra" })
                        })
                    ]
                })
            })
        );

        const row = ReviewListRows.fromReview(item);

        expect(row.stepTitle).toBe("Draft check");
        expect(row.owner).toEqual({
            type: "user",
            id: "user-7",
            displayName: "Edsger Dijkstra",
            identityType: "admin"
        });
    });

    it("leaves step fields empty for a review without a current step", () => {
        const item = ReviewDtoMapper.reviewWithFlags(
            createReviewWithFlagsDto({
                review: createReviewDto({
                    state: "cancelled",
                    isActive: false,
                    currentStepId: null,
                    currentStepState: null,
                    currentStepType: null
                })
            })
        );

        const row = ReviewListRows.fromReview(item);

        expect(row.reviewState).toBe(ReviewState.Cancelled);
        expect(row.stepId).toBeNull();
        expect(row.stepTitle).toBeNull();
        expect(row.stepColor).toBeNull();
        expect(row.stepState).toBeNull();
        expect(row.owner).toBeNull();
    });
});

describe("ReviewListRows.isSelectable", () => {
    it("is true for an approved review", () => {
        expect(ReviewListRows.isSelectable(ReviewState.Approved)).toBe(true);
    });

    it("is true for a row with no review state (content without a workflow)", () => {
        expect(ReviewListRows.isSelectable(null)).toBe(true);
    });

    it("is false for every other review state", () => {
        expect(ReviewListRows.isSelectable(ReviewState.InProgress)).toBe(false);
        expect(ReviewListRows.isSelectable(ReviewState.Rejected)).toBe(false);
        expect(ReviewListRows.isSelectable(ReviewState.Cancelled)).toBe(false);
    });
});
