// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { NO_ACCESS_MESSAGE } from "../noAccessMessage.js";
import { classifyReviewActionError } from "./classifyReviewActionError.js";
import { getActionErrorMessage } from "./getActionErrorMessage.js";
import { GENERIC_ERROR } from "./reviewErrorMessages.js";
import { NOT_FOUND_ERROR } from "./reviewErrorMessages.js";

const messageFor = (error: DomainError, transportMessage?: string): string => {
    const kind = classifyReviewActionError(error);
    return getActionErrorMessage(kind, error, transportMessage);
};

describe("getActionErrorMessage", () => {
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
