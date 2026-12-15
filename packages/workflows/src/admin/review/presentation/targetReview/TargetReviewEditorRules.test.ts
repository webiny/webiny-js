// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { TargetReviewEditorRules } from "./TargetReviewEditorRules.js";
import { MOVE_BLOCKED_IN_REVIEW } from "./moveBlockedInReview.js";

const CHECKING = "Checking review status…";
const FAILED = "The review status could not be loaded. Try again from the review bar.";
const NEEDS_REVIEW = "Publishing needs an approved review. Request a review first.";
const REJECTED =
    "This revision was rejected. Create a new revision to fix it, then request a new review.";
const IN_REVIEW = "This revision is in review. Publishing is allowed once every step approves.";

describe("TargetReviewEditorRules.of", () => {
    it("locks everything while the status loads (QBZ-1)", () => {
        const rules = TargetReviewEditorRules.of({
            status: "loading",
            reviewKind: "none",
            isUnpublished: false,
            canForcePublish: false
        });
        expect(rules).toEqual({
            allowsEditing: false,
            allowsPublishing: false,
            publishDisabledReason: CHECKING,
            moveDisabledReason: CHECKING,
            isForcePublish: false,
            allowsScheduling: false
        });
    });

    it("locks everything after a failed load", () => {
        const rules = TargetReviewEditorRules.of({
            status: "failed",
            reviewKind: "none",
            isUnpublished: false,
            canForcePublish: false
        });
        expect(rules).toEqual({
            allowsEditing: false,
            allowsPublishing: false,
            publishDisabledReason: FAILED,
            moveDisabledReason: FAILED,
            isForcePublish: false,
            allowsScheduling: false
        });
    });

    it("changes nothing for content without a workflow", () => {
        const rules = TargetReviewEditorRules.of({
            status: "noWorkflow",
            reviewKind: "none",
            isUnpublished: false,
            canForcePublish: false
        });
        expect(rules).toEqual({
            allowsEditing: true,
            allowsPublishing: true,
            publishDisabledReason: null,
            moveDisabledReason: null,
            isForcePublish: false,
            allowsScheduling: true
        });
    });

    it("allows editing but not publishing without a review", () => {
        const rules = TargetReviewEditorRules.of({
            status: "none",
            reviewKind: "none",
            isUnpublished: false,
            canForcePublish: false
        });
        expect(rules).toEqual({
            allowsEditing: true,
            allowsPublishing: false,
            publishDisabledReason: NEEDS_REVIEW,
            moveDisabledReason: null,
            isForcePublish: false,
            allowsScheduling: false
        });
    });

    it("allows publishing an unpublished revision with no review (Q19, R226)", () => {
        const rules = TargetReviewEditorRules.of({
            status: "none",
            reviewKind: "none",
            isUnpublished: true,
            canForcePublish: false
        });
        expect(rules).toEqual({
            allowsEditing: true,
            allowsPublishing: true,
            publishDisabledReason: null,
            moveDisabledReason: null,
            isForcePublish: false,
            allowsScheduling: true
        });
    });

    it("does not let isUnpublished override an active review", () => {
        const inProgress = TargetReviewEditorRules.of({
            status: "active",
            reviewKind: "inProgress",
            isUnpublished: true,
            canForcePublish: false
        });
        expect(inProgress).toEqual({
            allowsEditing: false,
            allowsPublishing: false,
            publishDisabledReason: IN_REVIEW,
            moveDisabledReason: MOVE_BLOCKED_IN_REVIEW,
            isForcePublish: false,
            allowsScheduling: false
        });
        const rejected = TargetReviewEditorRules.of({
            status: "active",
            reviewKind: "rejected",
            isUnpublished: true,
            canForcePublish: false
        });
        expect(rejected.allowsPublishing).toBe(false);
    });

    it("locks editing, publishing and moving while a review is in progress", () => {
        const rules = TargetReviewEditorRules.of({
            status: "active",
            reviewKind: "inProgress",
            isUnpublished: false,
            canForcePublish: false
        });
        expect(rules).toEqual({
            allowsEditing: false,
            allowsPublishing: false,
            publishDisabledReason: IN_REVIEW,
            moveDisabledReason: MOVE_BLOCKED_IN_REVIEW,
            isForcePublish: false,
            allowsScheduling: false
        });
    });

    it("allows publishing an approved revision but not editing it", () => {
        const rules = TargetReviewEditorRules.of({
            status: "active",
            reviewKind: "approved",
            isUnpublished: false,
            canForcePublish: false
        });
        expect(rules).toEqual({
            allowsEditing: false,
            allowsPublishing: true,
            publishDisabledReason: null,
            moveDisabledReason: null,
            isForcePublish: false,
            allowsScheduling: true
        });
    });

    it("locks a rejected revision for good", () => {
        const rules = TargetReviewEditorRules.of({
            status: "active",
            reviewKind: "rejected",
            isUnpublished: false,
            canForcePublish: false
        });
        expect(rules).toEqual({
            allowsEditing: false,
            allowsPublishing: false,
            publishDisabledReason: REJECTED,
            moveDisabledReason: null,
            isForcePublish: false,
            allowsScheduling: false
        });
    });

    it.each(["none", "rejected", "inProgress"] as const)(
        "force publishes %s for a listed user",
        kind => {
            const rules = TargetReviewEditorRules.of({
                status: kind === "none" ? "none" : "active",
                reviewKind: kind,
                isUnpublished: false,
                canForcePublish: true
            });
            expect(rules).toMatchObject({
                allowsEditing: kind === "none",
                allowsPublishing: true,
                isForcePublish: true,
                allowsScheduling: false,
                publishDisabledReason: null
            });
        }
    );

    it.each([
        { name: "approved", status: "active", reviewKind: "approved", isUnpublished: false },
        { name: "overridden", status: "active", reviewKind: "overridden", isUnpublished: false },
        { name: "noWorkflow", status: "noWorkflow", reviewKind: "none", isUnpublished: false },
        { name: "none and unpublished", status: "none", reviewKind: "none", isUnpublished: true }
    ] as const)("keeps isForcePublish false when publishing is allowed anyway: $name", row => {
        const rules = TargetReviewEditorRules.of({
            status: row.status,
            reviewKind: row.reviewKind,
            isUnpublished: row.isUnpublished,
            canForcePublish: true
        });
        expect(rules).toMatchObject({
            allowsPublishing: true,
            isForcePublish: false,
            allowsScheduling: true
        });
    });

    it("never force publishes while loading or after a failed load", () => {
        for (const status of ["loading", "failed"] as const) {
            const rules = TargetReviewEditorRules.of({
                status,
                reviewKind: "none",
                isUnpublished: false,
                canForcePublish: true
            });
            expect(rules).toMatchObject({
                allowsPublishing: false,
                isForcePublish: false,
                allowsScheduling: false
            });
        }
    });
});
