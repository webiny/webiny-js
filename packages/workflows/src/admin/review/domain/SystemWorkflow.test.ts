// @vitest-environment jsdom
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { CachedSystemWorkflow } from "./CachedSystemWorkflow.js";
import { SystemWorkflow } from "~/shared/review/SystemWorkflow.js";
import { createReview } from "~/admin/review/testing/reviewFixtures.js";
import { createReviewDto } from "~/admin/review/testing/reviewFixtures.js";
import { createStepDto } from "~/admin/review/testing/reviewFixtures.js";
import { ReviewDtoMapper } from "~/admin/review/gateway/ReviewDtoMapper.js";
import { ReviewState } from "~/shared/review/ReviewState.js";
import { StepState } from "~/shared/review/StepState.js";

describe("SystemWorkflow", () => {
    it("returns null for no review", () => {
        expect(SystemWorkflow.fromReview(null)).toBeNull();
    });

    it("describes an in-progress review by its current step", () => {
        const review = createReview();

        expect(SystemWorkflow.fromReview(review)).toEqual({
            workflowId: "workflow-1",
            reviewState: ReviewState.InProgress,
            stepId: "step-1",
            stepName: "Editorial check",
            stepState: StepState.Awaiting
        });
    });

    it("derives approved from an approved current step", () => {
        const review = ReviewDtoMapper.review(
            createReviewDto({
                state: "approved",
                currentStepId: "step-2",
                currentStepState: "approved",
                steps: [
                    createStepDto({ id: "step-1", title: "Draft check", state: "approved" }),
                    createStepDto({ id: "step-2", title: "Editorial check", state: "approved" })
                ]
            })
        );

        expect(SystemWorkflow.fromReview(review)).toEqual({
            workflowId: "workflow-1",
            reviewState: ReviewState.Approved,
            stepId: "step-2",
            stepName: "Editorial check",
            stepState: StepState.Approved
        });
    });

    it("derives rejected from a rejected current step", () => {
        const review = ReviewDtoMapper.review(
            createReviewDto({
                state: "rejected",
                currentStepId: "step-2",
                currentStepState: "rejected",
                steps: [
                    createStepDto({ id: "step-1", title: "Draft check", state: "approved" }),
                    createStepDto({ id: "step-2", title: "Editorial check", state: "rejected" })
                ]
            })
        );

        const value = SystemWorkflow.fromReview(review);

        expect(value?.reviewState).toBe(ReviewState.Rejected);
        expect(value?.stepState).toBe(StepState.Rejected);
    });

    it("keeps an in-review step as in progress", () => {
        const review = ReviewDtoMapper.review(
            createReviewDto({
                currentStepId: "step-1",
                currentStepState: "inReview",
                steps: [
                    createStepDto({ id: "step-1", title: "Draft check", state: "inReview" }),
                    createStepDto({ id: "step-2", title: "Editorial check", state: "pending" })
                ]
            })
        );

        expect(SystemWorkflow.fromReview(review)).toEqual({
            workflowId: "workflow-1",
            reviewState: ReviewState.InProgress,
            stepId: "step-1",
            stepName: "Draft check",
            stepState: StepState.InReview
        });
    });

    it("takes the first step that is not approved, whatever currentStepId says (server rule)", () => {
        const review = ReviewDtoMapper.review(
            createReviewDto({ currentStepId: null, currentStepState: null })
        );

        expect(SystemWorkflow.fromReview(review)).toEqual({
            workflowId: "workflow-1",
            reviewState: ReviewState.InProgress,
            stepId: "step-2",
            stepName: "Editorial check",
            stepState: StepState.Awaiting
        });
    });

    it("skips every approved step before the current one", () => {
        const review = ReviewDtoMapper.review(
            createReviewDto({
                currentStepId: "step-1",
                steps: [
                    createStepDto({ id: "step-1", title: "One", state: "approved" }),
                    createStepDto({ id: "step-2", title: "Two", state: "approved" }),
                    createStepDto({ id: "step-3", title: "Three", state: "inReview" })
                ]
            })
        );

        expect(SystemWorkflow.fromReview(review)?.stepId).toBe("step-3");
    });

    it("returns null for a cancelled review (the target is unlocked)", () => {
        const review = createReview({
            state: ReviewState.Cancelled,
            isActive: false,
            currentStepId: null,
            currentStepState: null
        });

        expect(SystemWorkflow.fromReview(review)).toBeNull();
    });

    it("returns null for a review without steps", () => {
        const review = createReview({ steps: [], currentStepId: null });

        expect(SystemWorkflow.fromReview(review)).toBeNull();
    });

    describe("equals", () => {
        const value = SystemWorkflow.fromReview(createReview());

        it("is true for two equal values and for null and null", () => {
            const same = SystemWorkflow.fromReview(createReview());

            expect(CachedSystemWorkflow.equals(value, same)).toBe(true);
            expect(CachedSystemWorkflow.equals(null, null)).toBe(true);
        });

        it("is false for undefined and null, and when one field differs", () => {
            const other = value ? { ...value, stepName: "Other" } : null;

            expect(CachedSystemWorkflow.equals(undefined, null)).toBe(false);
            expect(CachedSystemWorkflow.equals(value, other)).toBe(false);
        });
    });
});
