// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { SettingsUserName } from "~/admin/settings/presentation/userNames/SettingsUserName.js";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { UserNames } from "./UserNames.js";
import { createExclusion } from "~/admin/settings/testing/settingsFixtures.js";
import { createWorkflowUserSummary } from "~/admin/editor/testing/editorFixtures.js";

const entry = (userId: string) => {
    return createExclusion({ userId, reason: null, endsOn: null });
};

describe("UserNames#missingIds", () => {
    it("returns every id of the list in order when nothing is known", () => {
        const list = [entry("user-b"), entry("user-a")];

        expect(UserNames.empty().missingIds(list)).toEqual(["user-b", "user-a"]);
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

        expect(UserNames.from(known).missingIds(list)).toEqual(["user-c", "user-d"]);
    });

    it("asks for an id once", () => {
        const list = [entry("user-a"), entry("user-a")];

        expect(UserNames.empty().missingIds(list)).toEqual(["user-a"]);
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

describe("UserNames#withList", () => {
    it("names found users and marks missing ids as Deleted user", () => {
        const ana = createWorkflowUserSummary({ id: "user-a", displayName: "Ana Kovač" });

        const names = UserNames.empty().withList({ users: [ana], missingIds: ["user-b"] });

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

        const names = UserNames.empty().withList({ users: [ana], missingIds: [] });

        expect(names.get("user-a")?.teamNames).toEqual(["Editors", "Legal"]);
    });

    it("keeps the known names and leaves the source untouched", () => {
        const known = new Map<string, SettingsUserName>();
        known.set("user-c", { userId: "user-c", label: "Cid", state: "found", teamNames: [] });

        const names = UserNames.from(known).withList({ users: [], missingIds: [] });

        expect(names.get("user-c")?.label).toBe("Cid");
        expect(known.size).toBe(1);
    });

    it("replaces an unknown name with the answer", () => {
        const known = new Map<string, SettingsUserName>();
        known.set("user-a", { userId: "user-a", label: "user-a", state: "unknown", teamNames: [] });
        const ana = createWorkflowUserSummary({ id: "user-a", displayName: "Ana Kovač" });

        const names = UserNames.from(known).withList({ users: [ana], missingIds: [] });

        expect(names.get("user-a")?.state).toBe("found");
    });
});

describe("UserNames.searchOption", () => {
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

describe("UserNames#withFound", () => {
    it("adds the found user and keeps the other names", () => {
        const known = new Map<string, SettingsUserName>();
        known.set("user-c", { userId: "user-c", label: "Cid", state: "found", teamNames: [] });
        const ana = createWorkflowUserSummary({
            id: "user-a",
            displayName: "Ana Kovač",
            teams: [{ id: "team-1", name: "Editors" }]
        });

        const names = UserNames.from(known).withFound(ana);

        expect(names.get("user-a")).toEqual({
            userId: "user-a",
            label: "Ana Kovač",
            state: "found",
            teamNames: ["Editors"]
        });
        expect(names.get("user-c")?.label).toBe("Cid");
        expect(known.has("user-a")).toBe(false);
    });
});

describe("UserNames#withAnswers", () => {
    it("merges every successful answer and reports no failure", () => {
        const ana = createWorkflowUserSummary({ id: "user-a", displayName: "Ana Kovač" });
        const answers = [Result.ok({ users: [ana], missingIds: ["user-b"] })];

        const applied = UserNames.empty().withAnswers(answers);

        expect(applied.failed).toBe(false);
        expect(applied.noAccess).toBe(false);
        expect(applied.names.get("user-a")?.state).toBe("found");
        expect(applied.names.get("user-b")?.state).toBe("deleted");
    });

    it("reports a failed answer and keeps the names of the others", () => {
        const ana = createWorkflowUserSummary({ id: "user-a", displayName: "Ana Kovač" });
        const answers = [
            Result.fail(new DomainError({ message: "Network down." })),
            Result.ok({ users: [ana], missingIds: [] })
        ];

        const applied = UserNames.empty().withAnswers(answers);

        expect(applied.failed).toBe(true);
        expect(applied.noAccess).toBe(false);
        expect(applied.names.get("user-a")?.state).toBe("found");
    });

    it("stops at a not-authorized answer and reports no access", () => {
        const ana = createWorkflowUserSummary({ id: "user-a", displayName: "Ana Kovač" });
        const denied = new DomainError({
            message: "Not authorized.",
            code: "Workflows/Workflow/NotAuthorized"
        });
        const answers = [Result.fail(denied), Result.ok({ users: [ana], missingIds: [] })];

        const applied = UserNames.empty().withAnswers(answers);

        expect(applied.noAccess).toBe(true);
        expect(applied.names.get("user-a")).toBeUndefined();
    });
});
