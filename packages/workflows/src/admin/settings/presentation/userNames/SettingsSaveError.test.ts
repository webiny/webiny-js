// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { SettingsSaveError } from "./SettingsSaveError.js";

describe("SettingsSaveError.message (R325, Q68.2)", () => {
    it("shows the server's message for a server error", () => {
        const error = new DomainError({
            message: "This user is already in the list. Edit it instead.",
            code: "Workflows/Settings/Validation"
        });

        expect(SettingsSaveError.message(error)).toBe(
            "Could not save: This user is already in the list. Edit it instead."
        );
    });

    it("shows the server's message for NotAuthorized too", () => {
        const error = new DomainError({
            message: "Not authorized.",
            code: "Workflows/Workflow/NotAuthorized"
        });

        expect(SettingsSaveError.message(error)).toBe("Could not save: Not authorized.");
    });

    it("shows the standard alert for a failure without an answer", () => {
        expect(SettingsSaveError.message(new DomainError({ message: "Network down." }))).toBe(
            "The server did not respond, so nothing was changed. Try again."
        );
    });
});
