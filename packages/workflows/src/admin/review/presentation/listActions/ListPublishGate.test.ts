// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ListPublishGate } from "./ListPublishGate.js";
import { ReviewState } from "~/shared/review/ReviewState.js";
import type { ListPublishRow } from "./ListPublishRow.js";

// The editor rules' own texts (`TargetReviewEditorRules.of`).
const CHECKING = "Checking review status…";
const FAILED_REASON = "The review status could not be loaded. Try again from the review bar.";
const NEEDS_REVIEW = "Publishing needs an approved review. Request a review first.";
const IN_REVIEW_REASON =
    "This revision is in review. Publishing is allowed once every step approves.";
const REJECTED_REASON =
    "This revision was rejected. Create a new revision to fix it, then request a new review.";

describe("ListPublishGate.forRow", () => {
    it.each([
        ["in progress", ReviewState.InProgress, IN_REVIEW_REASON],
        ["rejected", ReviewState.Rejected, REJECTED_REASON],
        ["missing", null, NEEDS_REVIEW],
        ["cancelled", ReviewState.Cancelled, NEEDS_REVIEW]
    ])("blocks a row of a bound namespace whose review is %s", (_name, reviewState, reason) => {
        expect(
            ListPublishGate.forRow({
                workflowStatus: "bound",
                reviewState,
                isUnpublished: false
            })
        ).toBe(reason);
    });

    it("allows a row of a bound namespace whose review is approved", () => {
        expect(
            ListPublishGate.forRow({
                workflowStatus: "bound",
                reviewState: ReviewState.Approved,
                isUnpublished: false
            })
        ).toBeNull();
    });

    it("allows an unpublished row with no review, as the editor does", () => {
        expect(
            ListPublishGate.forRow({
                workflowStatus: "bound",
                reviewState: null,
                isUnpublished: true
            })
        ).toBeNull();
    });

    it.each([
        ["no review", null],
        ["a review in progress", ReviewState.InProgress]
    ])("allows a row of an unbound namespace with %s", (_name, reviewState) => {
        expect(
            ListPublishGate.forRow({
                workflowStatus: "unbound",
                reviewState,
                isUnpublished: false
            })
        ).toBeNull();
    });

    it.each([
        ["loading", "loading" as const, CHECKING],
        ["failed", "failed" as const, FAILED_REASON]
    ])("blocks while the binding is %s", (_name, workflowStatus, reason) => {
        expect(
            ListPublishGate.forRow({
                workflowStatus,
                reviewState: ReviewState.Approved,
                isUnpublished: false
            })
        ).toBe(reason);
    });
});

function createRow(reviewState: ReviewState | null): ListPublishRow {
    return { reviewState, isPublished: false, isUnpublished: false };
}

describe("ListPublishGate.forSelection", () => {
    it("allows a selection of approved rows of a bound namespace", () => {
        expect(
            ListPublishGate.forSelection({
                workflowStatus: "bound",
                rows: [createRow(ReviewState.Approved), createRow(ReviewState.Approved)],
                allSelected: false,
                hasMore: false
            })
        ).toBeNull();
    });

    it("blocks a selection with one row of a bound namespace that has no review", () => {
        expect(
            ListPublishGate.forSelection({
                workflowStatus: "bound",
                rows: [createRow(ReviewState.Approved), createRow(null)],
                allSelected: false,
                hasMore: false
            })
        ).toBe(NEEDS_REVIEW);
    });

    it("allows any selection of an unbound namespace, also with every row selected", () => {
        expect(
            ListPublishGate.forSelection({
                workflowStatus: "unbound",
                rows: [createRow(null)],
                allSelected: true,
                hasMore: true
            })
        ).toBeNull();
    });

    it("blocks every row selected on a bound namespace, the rows not loaded being unknown", () => {
        expect(
            ListPublishGate.forSelection({
                workflowStatus: "bound",
                rows: [createRow(ReviewState.Approved)],
                allSelected: true,
                hasMore: true
            })
        ).toBe(NEEDS_REVIEW);
    });

    it("allows every row selected when all of them are loaded and approved", () => {
        expect(
            ListPublishGate.forSelection({
                workflowStatus: "bound",
                rows: [createRow(ReviewState.Approved)],
                allSelected: true,
                hasMore: false
            })
        ).toBeNull();
    });

    it("blocks while the binding is loading", () => {
        expect(
            ListPublishGate.forSelection({
                workflowStatus: "loading",
                rows: [createRow(ReviewState.Approved)],
                allSelected: false,
                hasMore: false
            })
        ).toBe(CHECKING);
    });

    it("skips a published row, whose row action is Unpublish", () => {
        const published: ListPublishRow = { ...createRow(null), isPublished: true };
        expect(
            ListPublishGate.forSelection({
                workflowStatus: "bound",
                rows: [published, createRow(ReviewState.Approved)],
                allSelected: false,
                hasMore: false
            })
        ).toBeNull();
    });

    it("allows an unpublished row with no review, as the editor does", () => {
        const unpublished: ListPublishRow = { ...createRow(null), isUnpublished: true };
        expect(
            ListPublishGate.forSelection({
                workflowStatus: "bound",
                rows: [unpublished],
                allSelected: false,
                hasMore: false
            })
        ).toBeNull();
    });
});
