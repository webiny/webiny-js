// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { SettingsUserName } from "~/admin/settings/presentation/userNames/SettingsUserName.js";
import { UserNames } from "./UserNames.js";
import { createExclusion } from "~/admin/settings/testing/settingsFixtures.js";
import { createWorkflowUserSummary } from "~/admin/editor/testing/editorFixtures.js";

const entry = (userId: string) => {
    return createExclusion({ userId, reason: null, endsOn: null });
};

describe("UserNames.lookupIds (R321)", () => {
    it("returns every id of the list in order when nothing is known", () => {
        const list = [entry("user-b"), entry("user-a")];

        expect(UserNames.lookupIds(list, new Map())).toEqual(["user-b", "user-a"]);
    });

    it("skips found and deleted users and keeps unknown ones", () => {
        const known = new Map<string, SettingsUserName>();
        known.set("user-a", { userId: "user-a", label: "Ana", state: "found", teamNames: [] });
        known.set("user-b", {
            userId: "user-b",
            label: "Deleted user",
            state: "deleted",
            teamNames: []
        });
        known.set("user-c", { userId: "user-c", label: "user-c", state: "unknown", teamNames: [] });
        const list = [entry("user-a"), entry("user-b"), entry("user-c"), entry("user-d")];

        expect(UserNames.lookupIds(list, known)).toEqual(["user-c", "user-d"]);
    });

    it("asks for an id once", () => {
        const list = [entry("user-a"), entry("user-a")];

        expect(UserNames.lookupIds(list, new Map())).toEqual(["user-a"]);
    });
});

describe("UserNames.initials", () => {
    it("takes the first letters of the first and the last word", () => {
        expect(UserNames.initials("Marko Babić")).toBe("MB");
        expect(UserNames.initials("ana maria kovač")).toBe("AK");
    });

    it("takes the first two letters of a one-word name", () => {
        expect(UserNames.initials("admin")).toBe("AD");
    });

    it("has none for an empty name", () => {
        expect(UserNames.initials("   ")).toBeNull();
    });
});

describe("UserNames.merge (R321, D117)", () => {
    it("names found users and marks missing ids as Deleted user", () => {
        const ana = createWorkflowUserSummary({ id: "user-a", displayName: "Ana Kovač" });

        const names = UserNames.merge(new Map(), { users: [ana], missingIds: ["user-b"] });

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

        const names = UserNames.merge(new Map(), { users: [ana], missingIds: [] });

        expect(names.get("user-a")?.teamNames).toEqual(["Editors", "Legal"]);
    });

    it("keeps the known names and returns a new map", () => {
        const known = new Map<string, SettingsUserName>();
        known.set("user-c", { userId: "user-c", label: "Cid", state: "found", teamNames: [] });

        const names = UserNames.merge(known, { users: [], missingIds: [] });

        expect(names).not.toBe(known);
        expect(names.get("user-c")?.label).toBe("Cid");
    });

    it("replaces an unknown name with the answer", () => {
        const known = new Map<string, SettingsUserName>();
        known.set("user-a", { userId: "user-a", label: "user-a", state: "unknown", teamNames: [] });
        const ana = createWorkflowUserSummary({ id: "user-a", displayName: "Ana Kovač" });

        const names = UserNames.merge(known, { users: [ana], missingIds: [] });

        expect(names.get("user-a")?.state).toBe("found");
    });
});

describe("UserNames.searchOption (R324, Q64)", () => {
    const ivan = createWorkflowUserSummary({ id: "user-ivan", displayName: "Ivan Horvat" });

    it("lists a user who is not in the list as a pickable person", () => {
        expect(UserNames.searchOption(ivan, null)).toEqual({
            id: "user-ivan",
            label: "Ivan Horvat",
            description: null,
            warning: null,
            muted: false,
            disabled: false,
            icon: null,
            note: null
        });
    });

    it("describes a user with the names of the teams, joined with commas", () => {
        const member = createWorkflowUserSummary({
            id: "user-ivan",
            displayName: "Ivan Horvat",
            teams: [
                { id: "team-1", name: "Editors" },
                { id: "team-2", name: "Legal" }
            ]
        });

        expect(UserNames.searchOption(member, null).description).toBe("Editors, Legal");
    });

    it("disables a user who has a note, and shows the note", () => {
        const option = UserNames.searchOption(ivan, "Already excluded");

        expect(option.disabled).toBe(true);
        expect(option.note).toBe("Already excluded");
        expect(option.muted).toBe(false);
    });
});
