// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createReferenceLabel } from "~/admin/editor/testing/ruleFixtures.js";
import { createRuleReferences } from "~/admin/editor/testing/ruleFixtures.js";
import { createRuleValue } from "~/admin/editor/testing/ruleFixtures.js";
import type { RuleIssueContext } from "./RuleIssueContext.js";
import { RoutingRuleList } from "./RoutingRuleList.js";
import { isObservable } from "mobx";
import { observable } from "mobx";
import { RoutingRuleDraft } from "./RoutingRuleDraft.js";

const context = (overrides: Partial<RuleIssueContext> = {}): RuleIssueContext => {
    return {
        stepTeamIds: ["team-1"],
        references: createRuleReferences({
            users: [
                createReferenceLabel({ id: "user-in", label: "Ivan Horvat" }),
                createReferenceLabel({ id: "user-out", label: "Maja Kos" }),
                createReferenceLabel({ id: "user-gone", label: "Deleted user", state: "deleted" })
            ],
            teams: [
                createReferenceLabel({ id: "team-1", label: "Editors" }),
                createReferenceLabel({ id: "team-2", label: "Marketing" }),
                createReferenceLabel({ id: "team-gone", label: "Deleted team", state: "deleted" })
            ],
            folders: [
                createReferenceLabel({ id: "f1", label: "/Campaigns" }),
                createReferenceLabel({ id: "f9", label: "Restricted folder", state: "restricted" }),
                createReferenceLabel({ id: "fx", label: "Deleted folder", state: "deleted" })
            ],
            userTeamIds: { "user-in": ["team-1", "team-7"], "user-out": ["team-7"] }
        }),
        ...overrides
    };
};

describe("getRuleIssues: errors (R299, Q53)", () => {
    it("is an error when a rule has no target", () => {
        const issues = RoutingRuleList.issues(
            [createRuleValue({ id: "a", target: null })],
            context()
        );

        expect(issues).toEqual([
            {
                ruleId: "a",
                index: 0,
                kind: "error",
                field: "target",
                message: "Choose who this rule assigns to."
            }
        ]);
    });

    it("is an error when a user target is not in the reviewing teams and names the user", () => {
        const rule = createRuleValue({ id: "a", target: { type: "user", id: "user-out" } });

        expect(RoutingRuleList.issues([rule], context())).toEqual([
            {
                ruleId: "a",
                index: 0,
                kind: "error",
                field: "target",
                message: "Maja Kos is no longer in the reviewing teams."
            }
        ]);
    });

    it("is clean for a user target in one of the reviewing teams", () => {
        const rule = createRuleValue({ target: { type: "user", id: "user-in" } });

        expect(RoutingRuleList.issues([rule], context())).toEqual([]);
    });

    it("is an error when a user target was deleted", () => {
        const rule = createRuleValue({ id: "a", target: { type: "user", id: "user-gone" } });

        expect(RoutingRuleList.issues([rule], context())).toEqual([
            {
                ruleId: "a",
                index: 0,
                kind: "error",
                field: "target",
                message: "The assigned user was deleted."
            }
        ]);
    });

    it("is an error when a team target is not a reviewing team and names the team", () => {
        const rule = createRuleValue({ id: "a", target: { type: "team", id: "team-2" } });

        expect(RoutingRuleList.issues([rule], context())).toEqual([
            {
                ruleId: "a",
                index: 0,
                kind: "error",
                field: "target",
                message: "Marketing is not a reviewing team."
            }
        ]);
    });

    it("is clean for the pool of a reviewing team", () => {
        const rule = createRuleValue({ target: { type: "team", id: "team-1" } });

        expect(RoutingRuleList.issues([rule], context())).toEqual([]);
    });

    it("is an error when a team target was deleted and reports only the deleted message", () => {
        const rule = createRuleValue({ id: "a", target: { type: "team", id: "team-gone" } });

        expect(RoutingRuleList.issues([rule], context())).toEqual([
            {
                ruleId: "a",
                index: 0,
                kind: "error",
                field: "target",
                message: "The team was deleted."
            }
        ]);
    });

    it("flags a user target again once the step's teams change", () => {
        const rule = createRuleValue({ target: { type: "user", id: "user-in" } });

        expect(RoutingRuleList.issues([rule], context({ stepTeamIds: ["team-9"] }))).toHaveLength(
            1
        );
        expect(RoutingRuleList.issues([rule], context({ stepTeamIds: ["team-7"] }))).toEqual([]);
    });
});

describe("getRuleIssues: not flagged while unknown (R299)", () => {
    it("does not flag a user whose teams are unknown", () => {
        const references = createRuleReferences({
            users: [createReferenceLabel({ id: "user-x", label: "Luka Perić" })]
        });
        const rule = createRuleValue({ target: { type: "user", id: "user-x" } });

        expect(RoutingRuleList.issues([rule], context({ references }))).toEqual([]);
    });

    it("does not flag a target that is not resolved yet", () => {
        const references = createRuleReferences();
        const user = createRuleValue({ target: { type: "user", id: "user-x" } });
        const team = createRuleValue({ target: { type: "team", id: "team-x" } });

        expect(RoutingRuleList.issues([user, team], context({ references }))).toEqual([]);
    });
});

describe("getRuleIssues: warnings (R299)", () => {
    it("warns about a deleted folder and does not block", () => {
        const rule = createRuleValue({
            id: "a",
            folder: { id: "fx", type: "cms:article", includeDescendants: false }
        });

        expect(RoutingRuleList.issues([rule], context())).toEqual([
            {
                ruleId: "a",
                index: 0,
                kind: "warning",
                field: "folder",
                message: "The folder no longer exists."
            }
        ]);
    });

    it("warns about a deleted requester team", () => {
        const rule = createRuleValue({ id: "a", requesterTeamId: "team-gone" });

        expect(RoutingRuleList.issues([rule], context())).toEqual([
            {
                ruleId: "a",
                index: 0,
                kind: "warning",
                field: "requesterTeam",
                message: "The team was deleted."
            }
        ]);
    });

    it("has no warning for a restricted folder", () => {
        const rule = createRuleValue({
            folder: { id: "f9", type: "cms:article", includeDescendants: true }
        });

        expect(RoutingRuleList.issues([rule], context())).toEqual([]);
    });

    it("has no issue for a deleted requester user", () => {
        const rule = createRuleValue({ requesterUserId: "user-gone" });

        expect(RoutingRuleList.issues([rule], context())).toEqual([]);
    });

    it("has no issue for a found folder and a found requester team", () => {
        const rule = createRuleValue({
            requesterTeamId: "team-2",
            folder: { id: "f1", type: "cms:article", includeDescendants: true }
        });

        expect(RoutingRuleList.issues([rule], context())).toEqual([]);
    });
});

describe("getRuleIssues: several rules", () => {
    it("lists the issues in rule order with the rule's index and a target error before a warning of the same rule", () => {
        const rules = [
            createRuleValue({ id: "a" }),
            createRuleValue({
                id: "b",
                target: null,
                folder: { id: "fx", type: "cms:article", includeDescendants: false }
            }),
            createRuleValue({ id: "c", target: { type: "user", id: "user-out" } })
        ];

        const issues = RoutingRuleList.issues(rules, context());

        expect(issues.map(issue => [issue.ruleId, issue.index, issue.kind, issue.field])).toEqual([
            ["b", 1, "error", "target"],
            ["b", 1, "warning", "folder"],
            ["c", 2, "error", "target"]
        ]);
    });

    it("is empty for no rules", () => {
        expect(RoutingRuleList.issues([], context())).toEqual([]);
    });
});

describe("readRules (R293)", () => {
    it("returns the rules of a plain array", () => {
        const rules = [createRuleValue({ id: "r1" }), createRuleValue({ id: "r2" })];

        expect(RoutingRuleList.read(rules)).toEqual(rules);
    });

    it("turns an observable list of observable rules into plain data", () => {
        const rules = observable([
            createRuleValue({ id: "r1", preserved: { conditions: { a: 1 } } })
        ]);

        const plain = RoutingRuleList.read(rules);

        expect(plain).toEqual([createRuleValue({ id: "r1", preserved: { conditions: { a: 1 } } })]);
        expect(isObservable(plain)).toBe(false);
        expect(isObservable(plain[0])).toBe(false);
        expect(isObservable(plain[0].preserved)).toBe(false);
    });

    it("is an empty list for anything that is not a list", () => {
        expect(RoutingRuleList.read(null)).toEqual([]);
        expect(RoutingRuleList.read(undefined)).toEqual([]);
        expect(RoutingRuleList.read("r1")).toEqual([]);
        expect(RoutingRuleList.read({ id: "r1" })).toEqual([]);
    });
});

const A = createRuleValue({ id: "a" });

const B = createRuleValue({ id: "b" });

const C = createRuleValue({ id: "c" });

describe("addRule", () => {
    it("appends the rule and does not mutate the list", () => {
        const rules = [A, B];

        const next = RoutingRuleList.add(rules, C);

        expect(next.map(rule => rule.id)).toEqual(["a", "b", "c"]);
        expect(rules.map(rule => rule.id)).toEqual(["a", "b"]);
    });
});

describe("moveRule", () => {
    it("moves a rule up and down and keeps every id", () => {
        const rules = [A, B, C];

        const up = RoutingRuleList.move(rules, 2, 1);
        const down = RoutingRuleList.move(rules, 0, 1);
        const toEnd = RoutingRuleList.move(rules, 0, 2);

        expect(up.map(rule => rule.id)).toEqual(["a", "c", "b"]);
        expect(down.map(rule => rule.id)).toEqual(["b", "a", "c"]);
        expect(toEnd.map(rule => rule.id)).toEqual(["b", "c", "a"]);
    });

    it("keeps the rules themselves unchanged (ids stable across a move)", () => {
        const moved = RoutingRuleList.move([A, B, C], 1, 0);

        expect(moved[0]).toBe(B);
        expect(moved[1]).toBe(A);
        expect(moved[2]).toBe(C);
    });

    it("is a no-op at the bounds and for the same index", () => {
        const rules = [A, B, C];

        const beforeFirst = RoutingRuleList.move(rules, 0, -1);
        const afterLast = RoutingRuleList.move(rules, 2, 3);
        const fromBefore = RoutingRuleList.move(rules, -1, 0);
        const fromAfter = RoutingRuleList.move(rules, 3, 0);
        const sameIndex = RoutingRuleList.move(rules, 1, 1);

        expect(beforeFirst).toBe(rules);
        expect(afterLast).toBe(rules);
        expect(fromBefore).toBe(rules);
        expect(fromAfter).toBe(rules);
        expect(sameIndex).toBe(rules);
    });

    it("is a no-op for an index that is NaN or a fraction (final wave 9)", () => {
        const rules = [A, B, C];

        expect(RoutingRuleList.move(rules, Number.NaN, 1)).toBe(rules);
        expect(RoutingRuleList.move(rules, 0, Number.NaN)).toBe(rules);
        expect(RoutingRuleList.move(rules, 1.5, 0)).toBe(rules);
        expect(RoutingRuleList.move(rules, 0, 1.5)).toBe(rules);
    });

    it("does not mutate the list it moves in", () => {
        const rules = [A, B, C];

        RoutingRuleList.move(rules, 0, 2);

        expect(rules.map(rule => rule.id)).toEqual(["a", "b", "c"]);
    });
});

describe("removeRule", () => {
    it("removes the rule with that id and keeps the order of the rest", () => {
        const next = RoutingRuleList.remove([A, B, C], "b");

        expect(next.map(rule => rule.id)).toEqual(["a", "c"]);
    });

    it("changes nothing for an unknown id", () => {
        const next = RoutingRuleList.remove([A, B], "gone");

        expect(next.map(rule => rule.id)).toEqual(["a", "b"]);
    });
});

describe("updateRule", () => {
    it("merges one field and keeps the id, the other fields and preserved", () => {
        const rule = createRuleValue({
            id: "a",
            requesterTeamId: "team-2",
            preserved: { conditions: { modelId: "article" }, futureRuleKey: 1 }
        });

        const next = RoutingRuleList.update([rule, B], "a", { requesterUserId: "user-1" });

        expect(next[0]).toEqual({ ...rule, requesterUserId: "user-1" });
        expect(next[1]).toBe(B);
    });

    it("sets and clears a requester team and a folder", () => {
        const folder = { id: "folder-1", type: "cms:article", includeDescendants: true };
        const rule = createRuleValue({ id: "a" });

        const set = RoutingRuleList.update([rule], "a", { requesterTeamId: "team-2", folder });
        const cleared = RoutingRuleList.update(set, "a", { requesterTeamId: null, folder: null });

        expect(set[0].requesterTeamId).toBe("team-2");
        expect(set[0].folder).toEqual(folder);
        expect(cleared[0].requesterTeamId).toBeNull();
        expect(cleared[0].folder).toBeNull();
    });

    it("ignores a key the patch leaves undefined", () => {
        const rule = createRuleValue({ id: "a", requesterUserId: "user-1" });

        const next = RoutingRuleList.update([rule], "a", { requesterUserId: undefined });

        expect(next[0].requesterUserId).toBe("user-1");
    });

    it("drops a preserved target of an unknown type when a target is chosen or cleared", () => {
        const rule = createRuleValue({
            id: "a",
            target: null,
            preserved: { target: { type: "role", id: "role-1" }, futureRuleKey: 1 }
        });

        const chosen = RoutingRuleList.update([rule], "a", {
            target: { type: "user", id: "user-1" }
        });
        const cleared = RoutingRuleList.update([rule], "a", { target: null });

        expect(chosen[0].target).toEqual({ type: "user", id: "user-1" });
        expect(chosen[0].preserved).toEqual({ futureRuleKey: 1 });
        expect(cleared[0].preserved).toEqual({ futureRuleKey: 1 });
    });

    it("keeps preserved when the patch does not touch the target", () => {
        const rule = createRuleValue({
            id: "a",
            target: null,
            preserved: { target: { type: "role", id: "role-1" } }
        });

        const next = RoutingRuleList.update([rule], "a", { requesterUserId: "user-1" });

        expect(next[0].preserved).toEqual({ target: { type: "role", id: "role-1" } });
    });

    it("changes nothing for an unknown id and does not mutate its input", () => {
        const rules = [A, B];

        const next = RoutingRuleList.update(rules, "gone", { requesterUserId: "user-1" });

        expect(next).toEqual(rules);
        expect(rules[0].requesterUserId).toBeNull();
    });
});

describe("clearFolderCondition", () => {
    it("clears the folder and its subfolders flag and keeps the rest of the rule", () => {
        const rule = createRuleValue({
            id: "a",
            requesterUserId: "user-1",
            requesterTeamId: "team-2",
            folder: { id: "folder-9", type: "cms:article", includeDescendants: true },
            target: { type: "user", id: "user-3" },
            preserved: { conditions: { modelId: "article" } }
        });

        const next = RoutingRuleDraft.clearFolder(rule);

        expect(next).toEqual({ ...rule, folder: null });
        expect(rule.folder).not.toBeNull();
    });
});
