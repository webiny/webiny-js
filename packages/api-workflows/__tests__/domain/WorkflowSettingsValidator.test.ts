import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { WorkflowSettingsValidator } from "~/domain/settings/WorkflowSettingsValidator.js";
import { filterActiveExclusions } from "~/domain/settings/filterActiveExclusions.js";

describe("WorkflowSettingsValidator", () => {
    it("normalizes end dates to UTC, trims reasons and drops empty optionals", () => {
        const result = WorkflowSettingsValidator.validate({
            exclusions: [
                { userId: "user-a", reason: " On leave ", endsOn: "2026-10-09T23:59:59+02:00" },
                { userId: "user-b", reason: "   " }
            ],
            publishingOverrides: []
        });

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual({
            exclusions: [
                { userId: "user-a", reason: "On leave", endsOn: "2026-10-09T21:59:59.000Z" },
                { userId: "user-b" }
            ],
            publishingOverrides: []
        });
    });

    it("rejects a second entry for the same user", () => {
        const result = WorkflowSettingsValidator.validate({
            exclusions: [{ userId: "user-a" }, { userId: "user-a", reason: "Again" }],
            publishingOverrides: []
        });

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Workflows/Settings/Validation");
        expect(result.error.message).toBe("This user is already in the list. Edit it instead.");
        expect(result.error.data).toEqual({ userId: "user-a" });
    });

    it("rejects an entry without a user or with an invalid end date", () => {
        const noUser = WorkflowSettingsValidator.validate({
            exclusions: [{ userId: " " }],
            publishingOverrides: []
        });
        const badDate = WorkflowSettingsValidator.validate({
            exclusions: [{ userId: "user-a", endsOn: "next week" }],
            publishingOverrides: []
        });

        expect(noUser.error.message).toBe("Every exclusion needs a user.");
        expect(badDate.error.message).toBe('The end date "next week" is not a valid date.');
    });
});

describe("WorkflowSettingsValidator publishing overrides", () => {
    it("keeps valid publishing overrides, trimmed", () => {
        const result = WorkflowSettingsValidator.validate({
            exclusions: [],
            publishingOverrides: [
                { userId: " u1 ", app: " cms ", targets: [" article "] },
                { userId: "u1", app: "wb", targets: ["*"] }
            ]
        });

        expect(result.isOk()).toBe(true);
        expect(result.value.publishingOverrides).toEqual([
            { userId: "u1", app: "cms", targets: ["article"] },
            { userId: "u1", app: "wb", targets: ["*"] }
        ]);
    });

    it.each([
        ["a row without a user", [{ userId: " ", app: "cms", targets: ["a"] }]],
        ["a row without an app", [{ userId: "u1", app: " ", targets: ["a"] }]],
        ["a row without targets", [{ userId: "u1", app: "cms", targets: [] }]],
        ["a wildcard next to a target", [{ userId: "u1", app: "cms", targets: ["*", "article"] }]],
        [
            "the same user and app twice",
            [
                { userId: "u1", app: "cms", targets: ["a"] },
                { userId: "u1", app: "cms", targets: ["b"] }
            ]
        ]
    ])("refuses %s", (_name, publishingOverrides) => {
        const result = WorkflowSettingsValidator.validate({ exclusions: [], publishingOverrides });

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Workflows/Settings/Validation");
    });
});

describe("filterActiveExclusions", () => {
    it("keeps entries without an end date and entries that end later", () => {
        const now = new Date("2026-10-09T10:00:00.000Z");

        const active = filterActiveExclusions(
            [
                { userId: "user-a" },
                { userId: "user-b", endsOn: "2026-10-09T09:59:59.000Z" },
                { userId: "user-c", endsOn: "2026-10-09T10:00:00.001Z" }
            ],
            now
        );

        expect(active.map(exclusion => exclusion.userId)).toEqual(["user-a", "user-c"]);
    });
});
