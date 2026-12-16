// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ReviewListRows } from "~/admin/review/domain/ReviewListRows.js";
import { createReviewListItem } from "~/admin/review/testing/createReviewListItem.js";
import { ReviewStateTag } from "./ReviewStateTag.js";
import { StepState } from "~/shared/review/StepState.js";

describe("ReviewStateTag.forRow", () => {
    it("returns the step-state tag of a row with a step state", () => {
        const row = ReviewListRows.fromReview(
            createReviewListItem({ stepState: StepState.InReview })
        );

        expect(ReviewStateTag.forRow(row)).toEqual({
            label: "In review",
            variant: "accent-light",
            icon: "rate_review"
        });
    });

    it("returns no label and the neutral variant without a step state", () => {
        const row = { ...ReviewListRows.fromReview(createReviewListItem()), stepState: null };

        expect(ReviewStateTag.forRow(row)).toEqual({
            label: null,
            variant: "neutral-base-outline"
        });
    });

    it("gives a failed step the sync_problem icon", () => {
        const row = ReviewListRows.fromReview(
            createReviewListItem({ stepState: StepState.Failed })
        );

        expect(ReviewStateTag.forRow(row)).toEqual({
            label: "Failed",
            variant: "destructive-light",
            icon: "sync_problem"
        });
    });
});
