// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createWorkflowUserSummary } from "~/admin/editor/testing/editorFixtures.js";
import type { SettingsUserName } from "~/admin/settings/presentation/userNames/SettingsUserName.js";
import { mergeUserNames } from "~/admin/settings/presentation/userNames/mergeUserNames.js";

describe("mergeUserNames (R321, D117)", () => {
    it("names found users and marks missing ids as Deleted user", () => {
        const ana = createWorkflowUserSummary({ id: "user-a", displayName: "Ana Kovač" });

        const names = mergeUserNames(new Map(), { users: [ana], missingIds: ["user-b"] });

        expect(names.get("user-a")).toEqual({
            userId: "user-a",
            label: "Ana Kovač",
            state: "found",
            teamNames: []
        });
        expect(names.get("user-b")).toEqual({
            userId: "user-b",
            label: "Deleted user",
            state: "deleted",
            teamNames: []
        });
    });

    it("keeps the names of the user's teams", () => {
        const ana = createWorkflowUserSummary({
            id: "user-a",
            displayName: "Ana Kovač",
            teams: [
                { id: "team-1", name: "Editors" },
                { id: "team-2", name: "Legal" }
            ]
        });

        const names = mergeUserNames(new Map(), { users: [ana], missingIds: [] });

        expect(names.get("user-a")?.teamNames).toEqual(["Editors", "Legal"]);
    });

    it("keeps the known names and returns a new map", () => {
        const known = new Map<string, SettingsUserName>();
        known.set("user-c", { userId: "user-c", label: "Cid", state: "found", teamNames: [] });

        const names = mergeUserNames(known, { users: [], missingIds: [] });

        expect(names).not.toBe(known);
        expect(names.get("user-c")?.label).toBe("Cid");
    });

    it("replaces an unknown name with the answer", () => {
        const known = new Map<string, SettingsUserName>();
        known.set("user-a", { userId: "user-a", label: "user-a", state: "unknown", teamNames: [] });
        const ana = createWorkflowUserSummary({ id: "user-a", displayName: "Ana Kovač" });

        const names = mergeUserNames(known, { users: [ana], missingIds: [] });

        expect(names.get("user-a")?.state).toBe("found");
    });
});
