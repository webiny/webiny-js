// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { REVIEW_STATE_LABELS } from "./reviewStateLabels.js";
import { ReviewStateTag } from "~/admin/review/presentation/targetReview/ReviewStateTag.js";
import { ReviewState } from "~/shared/review/ReviewState.js";

describe("REVIEW_STATE_LABELS", () => {
    it("names every review state", () => {
        expect(REVIEW_STATE_LABELS).toEqual({
            [ReviewState.InProgress]: "In progress",
            [ReviewState.Approved]: "Approved",
            [ReviewState.Rejected]: "Rejected",
            [ReviewState.Cancelled]: "Cancelled",
            [ReviewState.Overridden]: "Force published"
        });
    });

    it("is the source of the state tag labels", () => {
        expect(ReviewStateTag.forReview(ReviewState.Approved)).toEqual({
            label: REVIEW_STATE_LABELS[ReviewState.Approved],
            variant: "success-light"
        });
        expect(ReviewStateTag.forReview(ReviewState.Rejected)).toEqual({
            label: REVIEW_STATE_LABELS[ReviewState.Rejected],
            variant: "destructive"
        });
    });

    it("has no state tag while the review is in progress or cancelled", () => {
        expect(ReviewStateTag.forReview(ReviewState.InProgress)).toBeNull();
        expect(ReviewStateTag.forReview(ReviewState.Cancelled)).toBeNull();
    });
});
