// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ReviewNotFoundError } from "~/admin/domain/review/errors.js";
import { ReviewActionError } from "./ReviewActionError.js";
import { NO_ACCESS_MESSAGE } from "../noAccessMessage.js";
import { GENERIC_ERROR } from "./reviewErrorMessages.js";
import { NOT_FOUND_ERROR } from "./reviewErrorMessages.js";

const failure = (code?: string): DomainError => {
    return new DomainError({ message: "Failed.", code });
};

describe("ReviewActionError.classify", () => {
    it("classifies TargetSync as its own kind (R266: the review was saved)", () => {
        expect(ReviewActionError.classify(failure("Workflows/Review/TargetSync"))).toBe(
            "targetSync"
        );
    });

    it.each([
        "Workflows/Review/StepNotCurrent",
        "Workflows/Review/InvalidState",
        "Workflows/Review/AlreadyActive"
    ])("keeps %s a conflict (a restart of a step that is not failed is one)", code => {
        expect(ReviewActionError.classify(failure(code))).toBe("conflict");
    });

    it("keeps the other kinds", () => {
        expect(ReviewActionError.classify(failure("Workflows/Review/Validation"))).toBe(
            "validation"
        );
        expect(ReviewActionError.classify(failure("Workflows/Workflow/NotAuthorized"))).toBe(
            "notAuthorized"
        );
        expect(ReviewActionError.classify(failure("Workflows/Review/NotFound"))).toBe("notFound");
        expect(ReviewActionError.classify(failure("Workflows/Review/TargetLocked"))).toBe(
            "generic"
        );
        expect(ReviewActionError.classify(failure())).toBe("generic");
    });

    it("classifies an error the admin raised by its code too", () => {
        expect(ReviewActionError.classify(new ReviewNotFoundError({ id: "r-1" }))).toBe("notFound");
    });
});

const messageFor = (error: DomainError, transportMessage?: string): string => {
    const kind = ReviewActionError.classify(error);
    return ReviewActionError.message(kind, error, transportMessage);
};

describe("ReviewActionError.message", () => {
    it("shows the no-access sentence for a not authorized error", () => {
        const error = new DomainError({
            message: "Nope.",
            code: "Workflows/Workflow/NotAuthorized"
        });
        expect(messageFor(error)).toBe(NO_ACCESS_MESSAGE);
    });

    it("shows the not found sentence for a missing review", () => {
        const error = new DomainError({ message: "Gone.", code: "Workflows/Review/NotFound" });
        expect(messageFor(error)).toBe(NOT_FOUND_ERROR);
        expect(NOT_FOUND_ERROR).toBe("This review no longer exists.");
    });

    it("shows the server message of an unclassified server rejection", () => {
        const locked = new DomainError({
            message: "The target is locked by another review.",
            code: "Workflows/Review/TargetLocked"
        });

        expect(messageFor(locked)).toBe("The target is locked by another review.");
    });

    it("falls back to the generic text for a failure with no code of its own", () => {
        expect(messageFor(new DomainError({ message: "Network." }))).toBe(GENERIC_ERROR);
        expect(GENERIC_ERROR).toBe(
            "The server did not respond, so nothing was changed. Try again."
        );
    });

    it("falls back to the generic text when the server message is empty", () => {
        const error = new DomainError({ message: "", code: "Workflows/Review/TargetLocked" });
        expect(messageFor(error)).toBe(GENERIC_ERROR);
    });

    it("uses the given transport message instead of the generic text", () => {
        expect(messageFor(new DomainError({ message: "Network." }), "Try later.")).toBe(
            "Try later."
        );
    });
});
