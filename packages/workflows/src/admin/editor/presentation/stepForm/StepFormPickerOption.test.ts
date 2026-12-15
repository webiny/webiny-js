// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createPickerOption } from "~/admin/editor/testing/createPickerOption.js";
import { createReferenceLabel } from "~/admin/editor/testing/ruleFixtures.js";
import { createReferencesFixture } from "~/admin/editor/testing/ruleFixtures.js";
import { StepFormPickerOption } from "./StepFormPickerOption.js";
import { createAppFolder } from "~/admin/editor/testing/editorFixtures.js";
import { createFolderOptions } from "~/admin/editor/testing/fakeReferenceOptionsPresenter.js";
import { createRuleReferences } from "~/admin/editor/testing/ruleFixtures.js";
import { createWorkflowUserSummary } from "~/admin/editor/testing/editorFixtures.js";

const IVAN = createPickerOption({ id: "user-1", label: "Ivan Horvat", icon: "person" });

describe("getReferenceSelection (R298, D117)", () => {
    it("is null for no value", () => {
        const selection = StepFormPickerOption.selection({
            id: null,
            kind: "user",
            known: [IVAN],
            ...createReferencesFixture()
        });

        expect(selection).toBeNull();
    });

    it("prefers a known option (a pick or a search result) over the resolved reference", () => {
        const references = createReferencesFixture({
            users: [createReferenceLabel({ id: "user-1", label: "Deleted user", state: "deleted" })]
        });

        const selection = StepFormPickerOption.selection({
            id: "user-1",
            kind: "user",
            known: [IVAN],
            ...references
        });

        expect(selection).toEqual(IVAN);
    });

    it("uses the resolved reference of the kind when nothing known has the id", () => {
        const references = createReferencesFixture({
            users: [createReferenceLabel({ id: "user-2", label: "Ana Kovač" })],
            teams: [createReferenceLabel({ id: "team-2", label: "Marketing" })],
            folders: [createReferenceLabel({ id: "folder-2", label: "/Partners" })]
        });

        const user = StepFormPickerOption.selection({
            id: "user-2",
            kind: "user",
            known: [],
            ...references
        });
        const team = StepFormPickerOption.selection({
            id: "team-2",
            kind: "team",
            known: [],
            ...references
        });
        const folder = StepFormPickerOption.selection({
            id: "folder-2",
            kind: "folder",
            known: [],
            ...references
        });

        expect(user?.label).toBe("Ana Kovač");
        expect(team?.label).toBe("Marketing");
        expect(folder?.label).toBe("/Partners");
    });

    it("looks only in the map of its kind", () => {
        const references = createReferencesFixture({
            teams: [createReferenceLabel({ id: "x", label: "Marketing" })]
        });

        const selection = StepFormPickerOption.selection({
            id: "x",
            kind: "user",
            known: [],
            ...references
        });

        expect(selection).toBeNull();
    });

    it("shows a deleted reference as its muted label", () => {
        const references = createReferencesFixture({
            users: [createReferenceLabel({ id: "user-9", label: "Deleted user", state: "deleted" })]
        });

        const selection = StepFormPickerOption.selection({
            id: "user-9",
            kind: "user",
            known: [],
            ...references
        });

        expect(selection).toEqual(
            createPickerOption({
                id: "user-9",
                label: "Deleted user",
                muted: true,
                icon: "person_off"
            })
        );
    });

    it("shows the neutral Searching label for an unresolved id while the resolution runs or after it failed", () => {
        const loading = createReferencesFixture({}, { loading: true });
        const failed = createReferencesFixture({}, { failed: true });

        const whileLoading = StepFormPickerOption.selection({
            id: "user-3",
            kind: "user",
            known: [],
            ...loading
        });
        const afterFailure = StepFormPickerOption.selection({
            id: "user-3",
            kind: "user",
            known: [],
            ...failed
        });

        const expected = createPickerOption({ id: "user-3", label: "Searching…", muted: true });
        expect(whileLoading).toEqual(expected);
        expect(afterFailure).toEqual(expected);
    });

    it("is null for an unresolved id once the resolution settled (the picker shows Unknown item)", () => {
        const selection = StepFormPickerOption.selection({
            id: "user-3",
            kind: "user",
            known: [],
            ...createReferencesFixture()
        });

        expect(selection).toBeNull();
    });
});

describe("getTeamNames (R307)", () => {
    it("unites the team search results, the chosen teams and the found rule teams", () => {
        const options = [createPickerOption({ id: "team-1", label: "Legal" })];
        const selected = [createPickerOption({ id: "team-2", label: "Marketing" })];
        const references = createRuleReferences({
            teams: [createReferenceLabel({ id: "team-3", label: "Press" })]
        });

        const names = StepFormPickerOption.teamNames(options, selected, references);

        expect(names.size).toBe(3);
        expect(names.get("team-1")).toBe("Legal");
        expect(names.get("team-2")).toBe("Marketing");
        expect(names.get("team-3")).toBe("Press");
    });

    it("leaves out a deleted rule team and lets the chosen label win over a search result", () => {
        const options = [createPickerOption({ id: "team-1", label: "Legal (old)" })];
        const selected = [createPickerOption({ id: "team-1", label: "Legal" })];
        const references = createRuleReferences({
            teams: [createReferenceLabel({ id: "team-9", label: "Deleted team", state: "deleted" })]
        });

        const names = StepFormPickerOption.teamNames(options, selected, references);

        expect(names.get("team-1")).toBe("Legal");
        expect(names.has("team-9")).toBe(false);
    });
});

describe("isRestrictedFolder (R292, QBZ-15)", () => {
    const folders = createFolderOptions({ items: [createAppFolder({ id: "folder-1" })] });

    it("is true for an id the list does not contain whose reference is restricted", () => {
        const references = createRuleReferences({
            folders: [
                createReferenceLabel({ id: "f9", label: "Restricted folder", state: "restricted" })
            ]
        });

        expect(StepFormPickerOption.isRestrictedFolder("f9", folders, references)).toBe(true);
    });

    it("is false for a listed folder, whatever the reference says", () => {
        const references = createRuleReferences({
            folders: [
                createReferenceLabel({
                    id: "folder-1",
                    label: "Restricted folder",
                    state: "restricted"
                })
            ]
        });

        expect(StepFormPickerOption.isRestrictedFolder("folder-1", folders, references)).toBe(
            false
        );
    });

    it("is false for no value, a deleted folder, a found one and an unresolved one", () => {
        const references = createRuleReferences({
            folders: [
                createReferenceLabel({ id: "f8", label: "Deleted folder", state: "deleted" }),
                createReferenceLabel({ id: "f7", label: "/Other" })
            ]
        });

        expect(StepFormPickerOption.isRestrictedFolder(null, folders, references)).toBe(false);
        expect(StepFormPickerOption.isRestrictedFolder("f8", folders, references)).toBe(false);
        expect(StepFormPickerOption.isRestrictedFolder("f7", folders, references)).toBe(false);
        expect(StepFormPickerOption.isRestrictedFolder("f6", folders, references)).toBe(false);
    });
});

describe("filterPickerOptions (R292)", () => {
    const options = [
        createPickerOption({ id: "f1", label: "/Campaigns" }),
        createPickerOption({ id: "f2", label: "/Partners" }),
        createPickerOption({ id: "f3", label: "/Campaigns/Spring" })
    ];

    it("returns every option for an empty or blank search", () => {
        expect(StepFormPickerOption.filter(options, "")).toEqual(options);
        expect(StepFormPickerOption.filter(options, "   ")).toEqual(options);
    });

    it("matches the label case-insensitively and keeps the order", () => {
        expect(StepFormPickerOption.filter(options, "CAMP").map(option => option.id)).toEqual([
            "f1",
            "f3"
        ]);
        expect(StepFormPickerOption.filter(options, " part ").map(option => option.id)).toEqual([
            "f2"
        ]);
    });

    it("returns nothing when nothing matches", () => {
        expect(StepFormPickerOption.filter(options, "zzz")).toEqual([]);
    });
});

const TEAM_NAMES = new Map([
    ["team-1", "Legal"],
    ["team-2", "Marketing"]
]);

describe("toUserPickerOption (R307)", () => {
    it("is the display name with no icon and no sub line when no team name is known", () => {
        const user = createWorkflowUserSummary({ id: "user-1", displayName: "Ivan Horvat" });

        expect(StepFormPickerOption.forUser(user)).toEqual(
            createPickerOption({ id: "user-1", label: "Ivan Horvat", icon: null })
        );
    });

    it("lists the known team names of the user, in the user's order, as the sub line", () => {
        const user = createWorkflowUserSummary({
            id: "user-1",
            displayName: "Ivan Horvat",
            teamIds: ["team-2", "team-9", "team-1"]
        });

        const option = StepFormPickerOption.forUser(user, TEAM_NAMES);

        expect(option.description).toBe("Marketing, Legal");
    });

    it("has no sub line when no team of the user has a known name", () => {
        const user = createWorkflowUserSummary({ teamIds: ["team-9"] });

        expect(StepFormPickerOption.forUser(user, TEAM_NAMES).description).toBeNull();
    });
});

describe("toFolderPickerOption (R292, R307)", () => {
    it("is the path as the label with the folder icon", () => {
        const folder = createAppFolder({ id: "folder-1", path: "/Campaigns/Spring" });

        expect(StepFormPickerOption.forFolder(folder)).toEqual(
            createPickerOption({ id: "folder-1", label: "/Campaigns/Spring", icon: "folder" })
        );
    });
});

describe("toReferencePickerOption (R298, D117)", () => {
    it("shows a found user and team by name without an icon, a found folder with its icon", () => {
        const user = createReferenceLabel({ id: "user-1", label: "Ivan Horvat" });
        const team = createReferenceLabel({ id: "team-1", label: "Marketing" });
        const folder = createReferenceLabel({ id: "folder-1", label: "/Campaigns" });

        expect(StepFormPickerOption.forReference(user, "user")).toEqual(
            createPickerOption({ id: "user-1", label: "Ivan Horvat", icon: null })
        );
        expect(StepFormPickerOption.forReference(team, "team")).toEqual(
            createPickerOption({ id: "team-1", label: "Marketing", icon: null })
        );
        expect(StepFormPickerOption.forReference(folder, "folder")).toEqual(
            createPickerOption({ id: "folder-1", label: "/Campaigns", icon: "folder" })
        );
    });

    it("shows a deleted user as muted Deleted user with the person_off icon", () => {
        const label = createReferenceLabel({
            id: "user-9",
            label: "Deleted user",
            state: "deleted"
        });

        expect(StepFormPickerOption.forReference(label, "user")).toEqual(
            createPickerOption({
                id: "user-9",
                label: "Deleted user",
                muted: true,
                icon: "person_off"
            })
        );
    });

    it("shows a deleted team as muted Deleted team with the group_off icon", () => {
        const label = createReferenceLabel({
            id: "team-9",
            label: "Deleted team",
            state: "deleted"
        });

        expect(StepFormPickerOption.forReference(label, "team")).toEqual(
            createPickerOption({
                id: "team-9",
                label: "Deleted team",
                muted: true,
                icon: "group_off"
            })
        );
    });

    it("shows a deleted folder as Deleted folder, not muted and with no icon", () => {
        const label = createReferenceLabel({ id: "f9", label: "Deleted folder", state: "deleted" });

        expect(StepFormPickerOption.forReference(label, "folder")).toEqual(
            createPickerOption({ id: "f9", label: "Deleted folder" })
        );
    });

    it("shows a restricted folder as muted, disabled Restricted folder with the lock icon", () => {
        const label = createReferenceLabel({
            id: "f9",
            label: "Restricted folder",
            state: "restricted"
        });

        expect(StepFormPickerOption.forReference(label, "folder")).toEqual(
            createPickerOption({
                id: "f9",
                label: "Restricted folder",
                muted: true,
                disabled: true,
                icon: "lock"
            })
        );
    });
});
