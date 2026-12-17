import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ReviewActiveOnTrashError } from "~/api/domain/review/errors.js";

describe("ReviewActiveOnTrashError.cancelReasonFor", () => {
    it("names why the review was cancelled", () => {
        expect(ReviewActiveOnTrashError.cancelReasonFor("trash")).toBe("content trashed");
        expect(ReviewActiveOnTrashError.cancelReasonFor("delete")).toBe("content deleted");
    });
});
