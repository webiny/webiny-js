import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { IdentifierFeedback } from "./IdentifierFeedback.js";

const CHECK_FAILED = "The check failed.";

describe("IdentifierFeedback", () => {
    it("notes a check that runs and an available identifier", () => {
        const checking = IdentifierFeedback.from({ kind: "checking" }, undefined);
        expect(checking.note).toBe("Checking…");
        expect(checking.validation).toBeUndefined();
        const available = IdentifierFeedback.from({ kind: "available" }, undefined);
        expect(available.note).toBe("Available");
        expect(available.validation).toBeUndefined();
    });

    it("fails validation for a taken or an invalid identifier", () => {
        const taken = IdentifierFeedback.from({ kind: "taken", takenByTitle: "Main" }, undefined);
        expect(taken.note).toBeUndefined();
        expect(taken.validation).toEqual({
            isValid: false,
            message: "Main already uses this identifier."
        });
        const invalid = IdentifierFeedback.from({ kind: "invalid" }, undefined);
        expect(invalid.validation).toEqual({
            isValid: false,
            message: "Use lowercase letters, numbers and hyphens."
        });
    });

    it("notes a failed check with the given note only", () => {
        const error = { kind: "error" as const, message: "Network." };
        expect(IdentifierFeedback.from(error, CHECK_FAILED).note).toBe(CHECK_FAILED);
        expect(IdentifierFeedback.from(error, undefined).note).toBeUndefined();
        expect(IdentifierFeedback.from(error, CHECK_FAILED).validation).toBeUndefined();
    });

    it("shows nothing for a missing or the current identifier", () => {
        for (const kind of ["missing", "current"] as const) {
            const feedback = IdentifierFeedback.from({ kind }, CHECK_FAILED);
            expect(feedback.note).toBeUndefined();
            expect(feedback.validation).toBeUndefined();
        }
    });

    it("gives the note and the validation as the input's props", () => {
        const taken = IdentifierFeedback.from({ kind: "taken", takenByTitle: "Main" }, undefined);
        expect(taken.toVm()).toEqual({
            note: undefined,
            validation: { isValid: false, message: "Main already uses this identifier." }
        });
        const failed = IdentifierFeedback.from({ kind: "error", message: "x" }, CHECK_FAILED);
        expect(failed.toVm()).toEqual({ note: CHECK_FAILED, validation: undefined });
    });
});
