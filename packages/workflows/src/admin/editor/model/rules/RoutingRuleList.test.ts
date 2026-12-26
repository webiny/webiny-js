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

describe("getRuleIssues: errors", () => {
    it("is an error when a rule has no target", () => {
        const issues = RoutingRuleList.from([createRuleValue({ id: "a", target: null })]).issues(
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

        expect(RoutingRuleList.from([rule]).issues(context())).toEqual([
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

        expect(RoutingRuleList.from([rule]).issues(context())).toEqual([]);
    });

    it("is an error when a user target was deleted", () => {
        const rule = createRuleValue({ id: "a", target: { type: "user", id: "user-gone" } });

        expect(RoutingRuleList.from([rule]).issues(context())).toEqual([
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

        expect(RoutingRuleList.from([rule]).issues(context())).toEqual([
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

        expect(RoutingRuleList.from([rule]).issues(context())).toEqual([]);
    });

    it("is an error when a team target was deleted and reports only the deleted message", () => {
        const rule = createRuleValue({ id: "a", target: { type: "team", id: "team-gone" } });

        expect(RoutingRuleList.from([rule]).issues(context())).toEqual([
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

        expect(
            RoutingRuleList.from([rule]).issues(context({ stepTeamIds: ["team-9"] }))
        ).toHaveLength(1);
        expect(RoutingRuleList.from([rule]).issues(context({ stepTeamIds: ["team-7"] }))).toEqual(
            []
        );
    });
});

describe("getRuleIssues: not flagged while unknown", () => {
    it("does not flag a user whose teams are unknown", () => {
        const references = createRuleReferences({
            users: [createReferenceLabel({ id: "user-x", label: "Luka Perić" })]
        });
        const rule = createRuleValue({ target: { type: "user", id: "user-x" } });

        expect(RoutingRuleList.from([rule]).issues(context({ references }))).toEqual([]);
    });

    it("does not flag a target that is not resolved yet", () => {
        const references = createRuleReferences();
        const user = createRuleValue({ target: { type: "user", id: "user-x" } });
        const team = createRuleValue({ target: { type: "team", id: "team-x" } });

        expect(RoutingRuleList.from([user, team]).issues(context({ references }))).toEqual([]);
    });
});

describe("getRuleIssues: warnings", () => {
    it("warns about a deleted folder and does not block", () => {
        const rule = createRuleValue({
            id: "a",
            folder: { id: "fx", type: "cms:article", includeDescendants: false }
        });

        expect(RoutingRuleList.from([rule]).issues(context())).toEqual([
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

        expect(RoutingRuleList.from([rule]).issues(context())).toEqual([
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

        expect(RoutingRuleList.from([rule]).issues(context())).toEqual([]);
    });

    it("has no issue for a deleted requester user", () => {
        const rule = createRuleValue({ requesterUserId: "user-gone" });

        expect(RoutingRuleList.from([rule]).issues(context())).toEqual([]);
    });

    it("has no issue for a found folder and a found requester team", () => {
        const rule = createRuleValue({
            requesterTeamId: "team-2",
            folder: { id: "f1", type: "cms:article", includeDescendants: true }
        });

        expect(RoutingRuleList.from([rule]).issues(context())).toEqual([]);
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

        const issues = RoutingRuleList.from(rules).issues(context());

        expect(issues.map(issue => [issue.ruleId, issue.index, issue.kind, issue.field])).toEqual([
            ["b", 1, "error", "target"],
            ["b", 1, "warning", "folder"],
            ["c", 2, "error", "target"]
        ]);
    });

    it("is empty for no rules", () => {
        expect(RoutingRuleList.from([]).issues(context())).toEqual([]);
    });
});

const A = createRuleValue({ id: "a" });

const B = createRuleValue({ id: "b" });

const C = createRuleValue({ id: "c" });

describe("read", () => {
    it("returns the rules of a plain array", () => {
        const rules = [createRuleValue({ id: "r1" }), createRuleValue({ id: "r2" })];

        expect(RoutingRuleList.read(rules).toArray()).toEqual(rules);
    });

    it("turns an observable list of observable rules into plain data", () => {
        const rules = observable([
            createRuleValue({ id: "r1", preserved: { conditions: { a: 1 } } })
        ]);

        const plain = RoutingRuleList.read(rules).toArray();

        expect(plain).toEqual([createRuleValue({ id: "r1", preserved: { conditions: { a: 1 } } })]);
        expect(isObservable(plain)).toBe(false);
        expect(isObservable(plain[0])).toBe(false);
        expect(isObservable(plain[0].preserved)).toBe(false);
    });

    it("is an empty list for anything that is not a list", () => {
        expect(RoutingRuleList.read(null).toArray()).toEqual([]);
        expect(RoutingRuleList.read(undefined).toArray()).toEqual([]);
        expect(RoutingRuleList.read("r1").toArray()).toEqual([]);
        expect(RoutingRuleList.read({ id: "r1" }).toArray()).toEqual([]);
    });
});

describe("from", () => {
    it("turns an observable list of observable rules into plain data", () => {
        const rules = observable([createRuleValue({ id: "r1", preserved: { a: 1 } })]);

        const plain = RoutingRuleList.from(rules).toArray();

        expect(isObservable(plain)).toBe(false);
        expect(isObservable(plain[0])).toBe(false);
        expect(isObservable(plain[0].preserved)).toBe(false);
    });
});

describe("toArray", () => {
    it("returns a copy, so changing it does not change the list", () => {
        const list = RoutingRuleList.from([A, B]);

        list.toArray().pop();

        expect(list.toArray().map(rule => rule.id)).toEqual(["a", "b"]);
    });
});

describe("addRule", () => {
    it("appends the rule and does not mutate the list", () => {
        const list = RoutingRuleList.from([A, B]);

        const next = list.add(C);

        expect(next.toArray().map(rule => rule.id)).toEqual(["a", "b", "c"]);
        expect(list.toArray().map(rule => rule.id)).toEqual(["a", "b"]);
    });
});

describe("moveRule", () => {
    it("moves a rule up and down and keeps every id", () => {
        const list = RoutingRuleList.from([A, B, C]);

        const up = list.move(2, 1);
        const down = list.move(0, 1);
        const toEnd = list.move(0, 2);

        expect(up.toArray().map(rule => rule.id)).toEqual(["a", "c", "b"]);
        expect(down.toArray().map(rule => rule.id)).toEqual(["b", "a", "c"]);
        expect(toEnd.toArray().map(rule => rule.id)).toEqual(["b", "c", "a"]);
    });

    it("keeps the rules themselves unchanged (ids stable across a move)", () => {
        const moved = RoutingRuleList.from([A, B, C]).move(1, 0).toArray();

        expect(moved[0]).toBe(B);
        expect(moved[1]).toBe(A);
        expect(moved[2]).toBe(C);
    });

    it("is a no-op at the bounds and for the same index", () => {
        const list = RoutingRuleList.from([A, B, C]);

        expect(list.move(0, -1)).toBe(list);
        expect(list.move(2, 3)).toBe(list);
        expect(list.move(-1, 0)).toBe(list);
        expect(list.move(3, 0)).toBe(list);
        expect(list.move(1, 1)).toBe(list);
    });

    it("is a no-op for an index that is NaN or a fraction (final wave 9)", () => {
        const list = RoutingRuleList.from([A, B, C]);

        expect(list.move(Number.NaN, 1)).toBe(list);
        expect(list.move(0, Number.NaN)).toBe(list);
        expect(list.move(1.5, 0)).toBe(list);
        expect(list.move(0, 1.5)).toBe(list);
    });

    it("does not mutate the list it moves in", () => {
        const list = RoutingRuleList.from([A, B, C]);

        list.move(0, 2);

        expect(list.toArray().map(rule => rule.id)).toEqual(["a", "b", "c"]);
    });
});

describe("removeRule", () => {
    it("removes the rule with that id and keeps the order of the rest", () => {
        const next = RoutingRuleList.from([A, B, C]).remove("b");

        expect(next.toArray().map(rule => rule.id)).toEqual(["a", "c"]);
    });

    it("changes nothing for an unknown id", () => {
        const next = RoutingRuleList.from([A, B]).remove("gone");

        expect(next.toArray().map(rule => rule.id)).toEqual(["a", "b"]);
    });
});

describe("updateRule", () => {
    it("merges one field and keeps the id, the other fields and preserved", () => {
        const rule = createRuleValue({
            id: "a",
            requesterTeamId: "team-2",
            preserved: { conditions: { modelId: "article" }, futureRuleKey: 1 }
        });

        const next = RoutingRuleList.from([rule, B])
            .update("a", { requesterUserId: "user-1" })
            .toArray();

        expect(next[0]).toEqual({ ...rule, requesterUserId: "user-1" });
        expect(next[1]).toBe(B);
    });

    it("sets and clears a requester team and a folder", () => {
        const folder = { id: "folder-1", type: "cms:article", includeDescendants: true };
        const rule = createRuleValue({ id: "a" });

        const setList = RoutingRuleList.from([rule]).update("a", {
            requesterTeamId: "team-2",
            folder
        });
        const set = setList.toArray();
        const cleared = setList.update("a", { requesterTeamId: null, folder: null }).toArray();

        expect(set[0].requesterTeamId).toBe("team-2");
        expect(set[0].folder).toEqual(folder);
        expect(cleared[0].requesterTeamId).toBeNull();
        expect(cleared[0].folder).toBeNull();
    });

    it("ignores a key the patch leaves undefined", () => {
        const rule = createRuleValue({ id: "a", requesterUserId: "user-1" });

        const next = RoutingRuleList.from([rule])
            .update("a", { requesterUserId: undefined })
            .toArray();

        expect(next[0].requesterUserId).toBe("user-1");
    });

    it("drops a preserved target of an unknown type when a target is chosen or cleared", () => {
        const rule = createRuleValue({
            id: "a",
            target: null,
            preserved: { target: { type: "role", id: "role-1" }, futureRuleKey: 1 }
        });

        const list = RoutingRuleList.from([rule]);
        const chosen = list.update("a", { target: { type: "user", id: "user-1" } }).toArray();
        const cleared = list.update("a", { target: null }).toArray();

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

        const next = RoutingRuleList.from([rule])
            .update("a", { requesterUserId: "user-1" })
            .toArray();

        expect(next[0].preserved).toEqual({ target: { type: "role", id: "role-1" } });
    });

    it("changes nothing for an unknown id and does not mutate its input", () => {
        const list = RoutingRuleList.from([A, B]);

        const next = list.update("gone", { requesterUserId: "user-1" });

        expect(next.toArray()).toEqual([A, B]);
        expect(A.requesterUserId).toBeNull();
    });

    it("clears the folder with a null patch and keeps the rest of the rule", () => {
        const rule = createRuleValue({
            id: "a",
            requesterUserId: "user-1",
            requesterTeamId: "team-2",
            folder: { id: "folder-9", type: "cms:article", includeDescendants: true },
            target: { type: "user", id: "user-3" },
            preserved: { conditions: { modelId: "article" } }
        });

        const next = RoutingRuleList.from([rule]).update("a", { folder: null }).toArray();

        expect(next[0]).toEqual({ ...rule, folder: null });
        expect(rule.folder).not.toBeNull();
    });
});
