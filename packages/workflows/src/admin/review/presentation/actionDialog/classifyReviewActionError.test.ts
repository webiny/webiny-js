// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ReviewNotFoundError } from "~/admin/domain/review/errors.js";
import { classifyReviewActionError } from "./classifyReviewActionError.js";

const failure = (code?: string): DomainError => {
    return new DomainError({ message: "Failed.", code });
};

describe("classifyReviewActionError", () => {
    it("classifies TargetSync as its own kind (R266: the review was saved)", () => {
        expect(classifyReviewActionError(failure("Workflows/Review/TargetSync"))).toBe(
            "targetSync"
        );
    });

    it.each([
        "Workflows/Review/StepNotCurrent",
        "Workflows/Review/InvalidState",
        "Workflows/Review/AlreadyActive"
    ])("keeps %s a conflict (a restart of a step that is not failed is one)", code => {
        expect(classifyReviewActionError(failure(code))).toBe("conflict");
    });

    it("keeps the other kinds", () => {
        expect(classifyReviewActionError(failure("Workflows/Review/Validation"))).toBe(
            "validation"
        );
        expect(classifyReviewActionError(failure("Workflows/Workflow/NotAuthorized"))).toBe(
            "notAuthorized"
        );
        expect(classifyReviewActionError(failure("Workflows/Review/NotFound"))).toBe("notFound");
        expect(classifyReviewActionError(failure("Workflows/Review/TargetLocked"))).toBe("generic");
        expect(classifyReviewActionError(failure())).toBe("generic");
    });

    it("classifies an error the admin raised by its code too", () => {
        expect(classifyReviewActionError(new ReviewNotFoundError({ id: "r-1" }))).toBe("notFound");
    });
});
