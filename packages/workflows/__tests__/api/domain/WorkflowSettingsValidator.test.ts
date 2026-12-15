import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { WorkflowSettingsValidator } from "~/api/domain/settings/WorkflowSettingsValidator.js";

describe("WorkflowSettingsValidator", () => {
    it("normalizes end dates to UTC, trims reasons and drops empty optionals", () => {
        const result = WorkflowSettingsValidator.validate({
            exclusions: [
                { userId: "user-a", reason: " On leave ", endsOn: "2026-10-09T23:59:59+02:00" },
                { userId: "user-b", reason: "   " }
            ]
        });

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual({
            exclusions: [
                { userId: "user-a", reason: "On leave", endsOn: "2026-10-09T21:59:59.000Z" },
                { userId: "user-b" }
            ]
        });
    });

    it("rejects a second entry for the same user", () => {
        const result = WorkflowSettingsValidator.validate({
            exclusions: [{ userId: "user-a" }, { userId: "user-a", reason: "Again" }]
        });

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Workflows/Settings/ValidationError");
        expect(result.error.message).toBe("This user is already in the list. Edit it instead.");
        expect(result.error.data).toEqual({ userId: "user-a" });
    });

    it("rejects an entry without a user or with an invalid end date", () => {
        const noUser = WorkflowSettingsValidator.validate({
            exclusions: [{ userId: " " }]
        });
        const badDate = WorkflowSettingsValidator.validate({
            exclusions: [{ userId: "user-a", endsOn: "next week" }]
        });

        expect(noUser.error.message).toBe("Every exclusion needs a user.");
        expect(badDate.error.message).toBe('The end date "next week" is not a valid date.');
    });
});
