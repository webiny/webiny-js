import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CorrelationId } from "~/api/domain/CorrelationId.js";

describe("CorrelationId", () => {
    it("generates a fresh id each time", () => {
        expect(CorrelationId.generate()).not.toBe(CorrelationId.generate());
    });

    it("gives every event of one review save the same id", () => {
        const at = "2026-12-10T10:00:00.000Z";

        expect(CorrelationId.ofReviewSave("review-1", at)).toBe(
            CorrelationId.ofReviewSave("review-1", at)
        );
    });

    it("gives another save of the review, or another review, a different id", () => {
        const id = CorrelationId.ofReviewSave("review-1", "2026-12-10T10:00:00.000Z");

        expect(CorrelationId.ofReviewSave("review-1", "2026-12-10T10:00:01.000Z")).not.toBe(id);
        expect(CorrelationId.ofReviewSave("review-2", "2026-12-10T10:00:00.000Z")).not.toBe(id);
    });

    it("is as long as a generated id", () => {
        const id = CorrelationId.ofReviewSave("review-1", "2026-12-10T10:00:00.000Z");

        expect(id).toHaveLength(CorrelationId.generate().length);
    });
});
