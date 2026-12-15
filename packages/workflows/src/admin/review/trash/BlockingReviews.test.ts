// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { BlockingReviews } from "./BlockingReviews.js";
import { createBlockingReview } from "~/admin/review/testing/reviewFixtures.js";
import type { ReviewActiveOnTrashErrorData } from "~/shared/review/errors.js";
import type { WorkflowBlockingReview } from "~/shared/workflow/WorkflowBlockingReview.js";
import { DomainError } from "@webiny/feature/admin";

describe("BlockingReviews.distinctTargets", () => {
    it("keeps the first review of every (model, targetId) in order", () => {
        const first = createBlockingReview({ reviewId: "r1" });
        const sameTarget = createBlockingReview({
            reviewId: "r2",
            targetRevisionId: "entry-1#0002"
        });
        const otherEntry = createBlockingReview({ reviewId: "r3", targetId: "entry-2" });
        const otherModel = createBlockingReview({ reviewId: "r4", model: "cms.page" });

        const result = BlockingReviews.distinctTargets([first, sameTarget, otherEntry, otherModel]);

        expect(result.map(item => item.reviewId)).toEqual(["r1", "r3", "r4"]);
    });

    it("returns an empty list for no reviews", () => {
        expect(BlockingReviews.distinctTargets([])).toEqual([]);
    });
});

function collected(reviews: WorkflowBlockingReview[]): ReviewActiveOnTrashErrorData {
    return { model: "cms.article", action: "trash", reviews };
}

describe("BlockingReviews.merge", () => {
    it("concatenates the reviews of every collected refusal in order", () => {
        const result = BlockingReviews.merge([
            collected([createBlockingReview({ reviewId: "r1", targetId: "e1" })]),
            collected([
                createBlockingReview({ reviewId: "r2", targetId: "e2" }),
                createBlockingReview({ reviewId: "r3", targetId: "e2" })
            ])
        ]);

        expect(result.map(item => item.reviewId)).toEqual(["r1", "r2", "r3"]);
    });

    it("lists a review that was collected twice only once", () => {
        const result = BlockingReviews.merge([
            collected([createBlockingReview({ reviewId: "r1", targetId: "e1" })]),
            collected([
                createBlockingReview({ reviewId: "r1", targetId: "e1" }),
                createBlockingReview({ reviewId: "r2", targetId: "e2" })
            ])
        ]);

        expect(result.map(item => item.reviewId)).toEqual(["r1", "r2"]);
    });

    it("returns an empty list for nothing collected", () => {
        expect(BlockingReviews.merge([])).toEqual([]);
    });
});

const data: ReviewActiveOnTrashErrorData = {
    model: "cms.article",
    action: "trash",
    reviews: [createBlockingReview()]
};

function refusal(payload: unknown, code: string = "Workflows/Review/ActiveReviewOnTrash") {
    return new DomainError({ message: "Refused.", code, data: payload as Record<string, any> });
}

describe("BlockingReviews.parse", () => {
    it("returns the data of an ActiveReviewOnTrash refusal", () => {
        expect(BlockingReviews.parse(refusal(data))).toEqual(data);
    });

    it("accepts the delete action", () => {
        const deleteData = { ...data, action: "delete" };
        expect(BlockingReviews.parse(refusal(deleteData))).toEqual(deleteData);
    });

    it("returns null for an error without a code of its own", () => {
        expect(BlockingReviews.parse(DomainError.from(new Error("boom")))).toBeNull();
    });

    it("returns null for another code", () => {
        expect(BlockingReviews.parse(refusal(data, "Workflows/Review/NotFound"))).toBeNull();
        expect(BlockingReviews.parse(refusal(data, "Workflows/Workflow/NotAuthorized"))).toBeNull();
    });

    it("returns null for malformed data", () => {
        expect(BlockingReviews.parse(refusal(null))).toBeNull();
        expect(BlockingReviews.parse(refusal("text"))).toBeNull();
        expect(BlockingReviews.parse(refusal({ ...data, reviews: "none" }))).toBeNull();
        expect(BlockingReviews.parse(refusal({ ...data, reviews: [] }))).toBeNull();
        expect(BlockingReviews.parse(refusal({ ...data, action: "move" }))).toBeNull();
        expect(BlockingReviews.parse(refusal({ ...data, model: 5 }))).toBeNull();
        expect(
            BlockingReviews.parse(refusal({ ...data, reviews: [{ reviewId: "review-1" }] }))
        ).toBeNull();
        const withoutRevision = { ...data.reviews[0], targetRevisionId: undefined };
        expect(BlockingReviews.parse(refusal({ ...data, reviews: [withoutRevision] }))).toBeNull();
    });
});

// The review blocks on its second of three steps, "Legal".
const LEGAL_STEP: Partial<WorkflowBlockingReview> = {
    stepPosition: 2,
    stepCount: 3,
    stepName: "Legal"
};

describe("BlockingReviews.warning", () => {
    it("builds the trash texts and one line per review", () => {
        const result = BlockingReviews.warning({
            action: "trash",
            reviews: [
                createBlockingReview(LEGAL_STEP),
                createBlockingReview({
                    reviewId: "review-2",
                    title: "Spring campaign",
                    stepPosition: 1,
                    stepCount: 1,
                    stepName: "Editor"
                })
            ]
        });

        expect(result.title).toBe("Review in progress");
        expect(result.body).toBe(
            "This content has a review in progress. Trashing it cancels the review."
        );
        expect(result.reviews).toEqual([
            "Launch article · Step 2 of 3 (Legal)",
            "Spring campaign · Step 1 of 1 (Editor)"
        ]);
    });

    it("builds the delete body", () => {
        const result = BlockingReviews.warning({
            action: "delete",
            reviews: [createBlockingReview(LEGAL_STEP)]
        });

        expect(result.body).toBe(
            "This content has a review in progress. Deleting it cancels the review."
        );
    });

    it("leaves the parenthesis out when the step has no name", () => {
        const result = BlockingReviews.warning({
            action: "trash",
            reviews: [createBlockingReview({ ...LEGAL_STEP, stepName: "" })]
        });

        expect(result.reviews).toEqual(["Launch article · Step 2 of 3"]);
    });
});
