// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { StepState } from "~/admin/review/domain/StepState.js";
import { toReviewListRow } from "~/admin/review/domain/toReviewListRow.js";
import { createReviewListItem } from "~/admin/review/testing/createReviewListItem.js";
import { getRowStateTag } from "./getRowStateTag.js";

describe("getRowStateTag", () => {
    it("returns the step-state tag of a row with a step state", () => {
        const row = toReviewListRow(createReviewListItem({ stepState: StepState.InReview }));

        expect(getRowStateTag(row)).toEqual({
            label: "In review",
            variant: "accent-light",
            icon: "rate_review"
        });
    });

    it("returns no label and the neutral variant without a step state", () => {
        const row = { ...toReviewListRow(createReviewListItem()), stepState: null };

        expect(getRowStateTag(row)).toEqual({ label: null, variant: "neutral-base-outline" });
    });

    it("gives a failed step the sync_problem icon", () => {
        const row = toReviewListRow(createReviewListItem({ stepState: StepState.Failed }));

        expect(getRowStateTag(row)).toEqual({
            label: "Failed",
            variant: "destructive-light",
            icon: "sync_problem"
        });
    });
});
