// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { parseActiveReviewOnTrash } from "./parseActiveReviewOnTrash.js";
import { createBlockingReview } from "~/admin/review/testing/reviewFixtures.js";
import type { ReviewActiveOnTrashErrorData } from "~/shared/review/errors.js";

const data: ReviewActiveOnTrashErrorData = {
    model: "cms.article",
    action: "trash",
    reviews: [createBlockingReview()]
};

function refusal(payload: unknown, code: string = "Workflows/Review/ActiveReviewOnTrash") {
    return new DomainError({ message: "Refused.", code, data: payload as Record<string, any> });
}

describe("parseActiveReviewOnTrash", () => {
    it("returns the data of an ActiveReviewOnTrash refusal", () => {
        expect(parseActiveReviewOnTrash(refusal(data))).toEqual(data);
    });

    it("accepts the delete action", () => {
        const deleteData = { ...data, action: "delete" };
        expect(parseActiveReviewOnTrash(refusal(deleteData))).toEqual(deleteData);
    });

    it("returns null for an error without a code of its own", () => {
        expect(parseActiveReviewOnTrash(DomainError.from(new Error("boom")))).toBeNull();
    });

    it("returns null for another code", () => {
        expect(parseActiveReviewOnTrash(refusal(data, "Workflows/Review/NotFound"))).toBeNull();
        expect(
            parseActiveReviewOnTrash(refusal(data, "Workflows/Workflow/NotAuthorized"))
        ).toBeNull();
    });

    it("returns null for malformed data", () => {
        expect(parseActiveReviewOnTrash(refusal(null))).toBeNull();
        expect(parseActiveReviewOnTrash(refusal("text"))).toBeNull();
        expect(parseActiveReviewOnTrash(refusal({ ...data, reviews: "none" }))).toBeNull();
        expect(parseActiveReviewOnTrash(refusal({ ...data, reviews: [] }))).toBeNull();
        expect(parseActiveReviewOnTrash(refusal({ ...data, action: "move" }))).toBeNull();
        expect(parseActiveReviewOnTrash(refusal({ ...data, model: 5 }))).toBeNull();
        expect(
            parseActiveReviewOnTrash(refusal({ ...data, reviews: [{ reviewId: "review-1" }] }))
        ).toBeNull();
        const withoutRevision = { ...data.reviews[0], targetRevisionId: undefined };
        expect(
            parseActiveReviewOnTrash(refusal({ ...data, reviews: [withoutRevision] }))
        ).toBeNull();
    });
});
