// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import "~/admin/types.js";
import { WbListPublishRow } from "./WbListPublishRow.js";
import { ReviewState } from "@webiny/workflows/shared/review/ReviewState.js";
import { StepState } from "@webiny/workflows/shared/review/StepState.js";

describe("WbListPublishRow.fromPage", () => {
    it("reads the review state and the status of a page", () => {
        const row = WbListPublishRow.fromPage({
            status: "published",
            system: {
                workflow: {
                    workflowId: "workflow-1",
                    reviewState: ReviewState.Approved,
                    stepId: "step-1",
                    stepName: "Legal",
                    stepState: StepState.InReview
                }
            }
        });

        expect(row).toEqual({
            reviewState: ReviewState.Approved,
            isPublished: true,
            isUnpublished: false
        });
    });

    it("reads a page with no review", () => {
        expect(WbListPublishRow.fromPage({ status: "unpublished", system: null })).toEqual({
            reviewState: null,
            isPublished: false,
            isUnpublished: true
        });
    });
});
