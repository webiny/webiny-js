// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createRuleReferences } from "~/admin/editor/testing/ruleFixtures.js";
import { RuleReferences } from "./RuleReferences.js";

describe("RuleReferences.unresolvedIds", () => {
    it("keeps only the ids no map holds", () => {
        const references = createRuleReferences({
            users: [{ id: "user-1", label: "Ada", state: "found" }],
            teams: [{ id: "team-9", label: "Deleted team", state: "deleted" }],
            folders: [{ id: "f1", label: "/News", state: "found" }]
        });

        const missing = references.unresolvedIds({
            userIds: ["user-1", "user-2"],
            teamIds: ["team-9", "team-8"],
            folders: [
                { id: "f1", type: "cms:article" },
                { id: "f2", type: "cms:article" }
            ]
        });

        expect(missing).toEqual({
            userIds: ["user-2"],
            teamIds: ["team-8"],
            folders: [{ id: "f2", type: "cms:article" }]
        });
    });
});

describe("RuleReferences.withFoundUsers and withFoundTeams", () => {
    it("add found entries and the users' team ids without touching the other maps", () => {
        const empty = RuleReferences.empty();

        const withUsers = empty.withFoundUsers([
            { id: "user-1", displayName: "Ada Lovelace", teamIds: ["team-1", "team-2"], teams: [] }
        ]);
        const withTeams = withUsers.withFoundTeams([
            { id: "team-1", name: "Editors", memberCount: 3 }
        ]);

        expect(withTeams.users.get("user-1")).toEqual({
            id: "user-1",
            label: "Ada Lovelace",
            state: "found"
        });
        expect(withTeams.userTeamIds.get("user-1")).toEqual(["team-1", "team-2"]);
        expect(withTeams.teams.get("team-1")).toEqual({
            id: "team-1",
            label: "Editors",
            state: "found"
        });
        expect(empty.users.size).toBe(0);
    });

    it("replaces an older entry of the same id", () => {
        const deleted = createRuleReferences({
            users: [{ id: "user-1", label: "Deleted user", state: "deleted" }]
        });

        const found = deleted.withFoundUsers([
            { id: "user-1", displayName: "Ada Lovelace", teamIds: [], teams: [] }
        ]);

        expect(found.users.get("user-1")?.state).toBe("found");
    });
});

describe("RuleReferences.resolve (R298)", () => {
    const requested = {
        userIds: ["user-1", "user-2"],
        teamIds: ["team-8", "team-9"],
        folders: [
            { id: "f1", type: "cms:article" },
            { id: "f2", type: "cms:article" },
            { id: "f3", type: "cms:article" },
            { id: "f4", type: "cms:article" }
        ]
    };

    it("labels found, deleted, restricted and unresolved references", () => {
        const references = RuleReferences.resolve({
            previous: RuleReferences.empty(),
            requested,
            users: [{ id: "user-1", displayName: "Ada Lovelace", teamIds: ["team-1"], teams: [] }],
            missingUserIds: ["user-2"],
            teams: [{ id: "team-8", name: "Marketing", memberCount: 2 }],
            missingTeamIds: ["team-9"],
            folders: [{ id: "f1", path: "/News" }],
            folderExistence: new Map([
                ["f2", true],
                ["f3", false]
            ])
        });

        expect(references.users.get("user-1")).toEqual({
            id: "user-1",
            label: "Ada Lovelace",
            state: "found"
        });
        expect(references.userTeamIds.get("user-1")).toEqual(["team-1"]);
        expect(references.users.get("user-2")).toEqual({
            id: "user-2",
            label: "Deleted user",
            state: "deleted"
        });
        expect(references.teams.get("team-8")?.label).toBe("Marketing");
        expect(references.teams.get("team-9")).toEqual({
            id: "team-9",
            label: "Deleted team",
            state: "deleted"
        });
        expect(references.folders.get("f1")).toEqual({
            id: "f1",
            label: "/News",
            state: "found"
        });
        expect(references.folders.get("f2")).toEqual({
            id: "f2",
            label: "Restricted folder",
            state: "restricted"
        });
        expect(references.folders.get("f3")).toEqual({
            id: "f3",
            label: "Deleted folder",
            state: "deleted"
        });
        // No answer for f4 (the existence check failed): it stays unresolved.
        expect(references.folders.has("f4")).toBe(false);
    });

    it("keeps what was resolved before and does not change the previous maps", () => {
        const previous = createRuleReferences({
            users: [{ id: "user-7", label: "Grace Hopper", state: "found" }]
        });

        const references = RuleReferences.resolve({
            previous,
            requested: { userIds: [], teamIds: [], folders: [] },
            users: [],
            missingUserIds: [],
            teams: [],
            missingTeamIds: [],
            folders: [],
            folderExistence: new Map()
        });

        expect(references.users.get("user-7")?.label).toBe("Grace Hopper");
        expect(references).not.toBe(previous);
    });
});

describe("RuleReferences.pruned", () => {
    it("keeps only the entries of the wanted ids", () => {
        const references = createRuleReferences({
            users: [
                { id: "user-1", label: "Ada", state: "found" },
                { id: "user-2", label: "Deleted user", state: "deleted" }
            ],
            teams: [{ id: "team-8", label: "Marketing", state: "found" }],
            folders: [{ id: "f1", label: "/News", state: "found" }],
            userTeamIds: { "user-1": ["team-1"], "user-2": [] }
        });

        const pruned = references.pruned({
            userIds: ["user-1"],
            teamIds: [],
            folders: [{ id: "f1", type: "cms:article" }]
        });

        expect([...pruned.users.keys()]).toEqual(["user-1"]);
        expect([...pruned.userTeamIds.keys()]).toEqual(["user-1"]);
        expect(pruned.teams.size).toBe(0);
        expect([...pruned.folders.keys()]).toEqual(["f1"]);
    });
});

describe("RuleReferences.labelFor (R298, D117)", () => {
    it("shows the name of a found reference", () => {
        expect(
            RuleReferences.empty().labelFor({
                kind: "user",
                id: "user-1",
                name: "Ivan Horvat",
                state: "found"
            })
        ).toEqual({ id: "user-1", label: "Ivan Horvat", state: "found" });
        expect(
            RuleReferences.empty().labelFor({
                kind: "team",
                id: "team-1",
                name: "Marketing",
                state: "found"
            })
        ).toEqual({ id: "team-1", label: "Marketing", state: "found" });
        expect(
            RuleReferences.empty().labelFor({
                kind: "folder",
                id: "f1",
                name: "/Campaigns",
                state: "found"
            })
        ).toEqual({ id: "f1", label: "/Campaigns", state: "found" });
    });

    it("shows Unknown item for a found reference without a name", () => {
        const label = RuleReferences.empty().labelFor({
            kind: "user",
            id: "user-1",
            name: null,
            state: "found"
        });

        expect(label.label).toBe("Unknown item");
    });

    it("names a deleted user, team and folder", () => {
        const user = RuleReferences.empty().labelFor({
            kind: "user",
            id: "u",
            name: null,
            state: "deleted"
        });
        const team = RuleReferences.empty().labelFor({
            kind: "team",
            id: "t",
            name: null,
            state: "deleted"
        });
        const folder = RuleReferences.empty().labelFor({
            kind: "folder",
            id: "f",
            name: null,
            state: "deleted"
        });

        expect(user).toEqual({ id: "u", label: "Deleted user", state: "deleted" });
        expect(team).toEqual({ id: "t", label: "Deleted team", state: "deleted" });
        expect(folder).toEqual({ id: "f", label: "Deleted folder", state: "deleted" });
    });

    it("names a restricted folder and ignores any name it was given", () => {
        const label = RuleReferences.empty().labelFor({
            kind: "folder",
            id: "f9",
            name: "/Partners",
            state: "restricted"
        });

        expect(label).toEqual({ id: "f9", label: "Restricted folder", state: "restricted" });
    });
});
