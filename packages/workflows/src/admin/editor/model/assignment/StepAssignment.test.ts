// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { StepAssignment } from "./StepAssignment.js";
import { createRuleValue } from "~/admin/editor/testing/ruleFixtures.js";
import { createAssignmentValue } from "~/admin/editor/testing/ruleFixtures.js";

const STORED = {
    strategy: "roundRobin",
    allowManualPick: true,
    futureAssignmentKey: { nested: [1, 2] },
    rules: [
        {
            id: "r1",
            conditions: {
                requesterUserId: "user-1",
                requesterTeamId: "team-2",
                folder: { id: "folder-1", type: "cms:article", includeDescendants: true },
                modelId: "article",
                futureCondition: "x"
            },
            target: { type: "user", id: "user-3" },
            futureRuleKey: true
        },
        {
            id: "r2",
            conditions: {
                folder: { id: "folder-9", type: "cms:other", includeDescendants: false }
            },
            target: { type: "team", id: "team-1" }
        }
    ]
};

describe("readAssignment: a step without an assignment", () => {
    it("reads null as the review defaults", () => {
        expect(StepAssignment.read(null).toValue()).toEqual({
            strategy: "none",
            allowManualPick: false,
            rules: [],
            preserved: {}
        });
    });
});

describe("readAssignment: the typed value", () => {
    it("reads the strategy, the pick toggle and every editable condition", () => {
        const value = StepAssignment.read(STORED).toValue();

        expect(value.strategy).toBe("roundRobin");
        expect(value.allowManualPick).toBe(true);
        expect(value.rules[0]).toEqual({
            id: "r1",
            requesterUserId: "user-1",
            requesterTeamId: "team-2",
            folder: { id: "folder-1", type: "cms:article", includeDescendants: true },
            target: { type: "user", id: "user-3" },
            preserved: {
                conditions: { modelId: "article", futureCondition: "x" },
                futureRuleKey: true
            }
        });
    });

    it("keeps a foreign folder type as stored", () => {
        const value = StepAssignment.read(STORED).toValue();

        expect(value.rules[1].folder).toEqual({
            id: "folder-9",
            type: "cms:other",
            includeDescendants: false
        });
        expect(value.rules[1].requesterUserId).toBeNull();
        expect(value.rules[1].requesterTeamId).toBeNull();
    });

    it("keeps an unknown assignment key under preserved", () => {
        expect(StepAssignment.read(STORED).toValue().preserved).toEqual({
            futureAssignmentKey: { nested: [1, 2] }
        });
    });

    it("reads a rule without conditions and without preserved keys cleanly", () => {
        const value = StepAssignment.read({
            strategy: "none",
            allowManualPick: false,
            rules: [{ id: "r1", conditions: {}, target: { type: "team", id: "team-1" } }]
        }).toValue();

        expect(value.rules[0]).toEqual(createRuleValue({ id: "r1" }));
    });

    it("reads a non-boolean pick toggle as false", () => {
        const value = StepAssignment.read({
            strategy: "none",
            allowManualPick: "yes",
            rules: []
        }).toValue();

        expect(value.allowManualPick).toBe(false);
    });

    it("treats rules that are not a list as no rules and drops entries that are not objects", () => {
        const notAList = StepAssignment.read({
            strategy: "none",
            allowManualPick: false,
            rules: "x"
        }).toValue();

        expect(notAList.rules).toEqual([]);

        const value = StepAssignment.read({
            strategy: "none",
            allowManualPick: false,
            rules: [null, 3, { id: "r1", conditions: {}, target: { type: "team", id: "team-1" } }]
        }).toValue();

        expect(value.rules.map(rule => rule.id)).toEqual(["r1"]);
    });
});

describe("readAssignment: odd saved data", () => {
    it("reads an unknown strategy as no strategy and keeps the raw value", () => {
        const value = StepAssignment.read({
            strategy: "weighted",
            allowManualPick: false,
            rules: []
        }).toValue();

        expect(value.strategy).toBeNull();
        expect(value.preserved).toEqual({ strategy: "weighted" });
    });

    it("reads a missing strategy as no strategy with nothing preserved", () => {
        const value = StepAssignment.read({ allowManualPick: false, rules: [] }).toValue();

        expect(value.strategy).toBeNull();
        expect(value.preserved).toEqual({});
    });

    it("reads a target of an unknown type as no target and keeps it raw", () => {
        const value = StepAssignment.read({
            strategy: "none",
            allowManualPick: false,
            rules: [{ id: "r1", conditions: {}, target: { type: "role", id: "role-1" } }]
        }).toValue();

        expect(value.rules[0].target).toBeNull();
        expect(value.rules[0].preserved).toEqual({ target: { type: "role", id: "role-1" } });
    });

    it("reads a rule without a target as no target and nothing preserved", () => {
        const value = StepAssignment.read({
            strategy: "none",
            allowManualPick: false,
            rules: [{ id: "r1", conditions: {} }]
        }).toValue();

        expect(value.rules[0].target).toBeNull();
        expect(value.rules[0].preserved).toEqual({});
    });

    it("keeps a malformed requester user and a malformed folder raw under the conditions", () => {
        const value = StepAssignment.read({
            strategy: "none",
            allowManualPick: false,
            rules: [
                {
                    id: "r1",
                    conditions: { requesterUserId: 5, folder: { id: "folder-1" } },
                    target: { type: "team", id: "team-1" }
                }
            ]
        }).toValue();

        expect(value.rules[0].requesterUserId).toBeNull();
        expect(value.rules[0].folder).toBeNull();
        expect(value.rules[0].preserved).toEqual({
            conditions: { requesterUserId: 5, folder: { id: "folder-1" } }
        });
    });

    it("gives a rule without an id and every duplicate id a new unique id, and keeps the first of a duplicate", () => {
        const target = { type: "team", id: "team-1" };
        const value = StepAssignment.read({
            strategy: "none",
            allowManualPick: false,
            rules: [
                { conditions: {}, target },
                { id: "dup", conditions: {}, target },
                { id: "dup", conditions: {}, target },
                { id: "", conditions: {}, target }
            ]
        }).toValue();

        const ids = value.rules.map(rule => rule.id);

        expect(ids[1]).toBe("dup");
        expect(ids[0]).toMatch(/^r[a-z0-9]{12}$/);
        expect(ids[2]).toMatch(/^r[a-z0-9]{12}$/);
        expect(ids[3]).toMatch(/^r[a-z0-9]{12}$/);
        expect(new Set(ids).size).toBe(4);
    });

    it("does not reuse a stored id that appears later in the list for a generated one", () => {
        const target = { type: "team", id: "team-1" };
        const value = StepAssignment.read({
            strategy: "none",
            allowManualPick: false,
            rules: [
                { conditions: {}, target },
                { id: "kept", conditions: {}, target }
            ]
        }).toValue();

        expect(value.rules[0].id).not.toBe("kept");
        expect(value.rules[1].id).toBe("kept");
    });
});

const FULL = {
    strategy: "leastLoaded",
    allowManualPick: true,
    futureAssignmentKey: { nested: [1, 2] },
    rules: [
        {
            id: "r1",
            conditions: {
                requesterUserId: "user-1",
                requesterTeamId: "team-2",
                folder: { id: "folder-1", type: "cms:article", includeDescendants: true },
                modelId: "article",
                futureCondition: "x"
            },
            target: { type: "user", id: "user-3" },
            futureRuleKey: true
        },
        {
            id: "r2",
            conditions: {
                folder: { id: "folder-9", type: "wb:page", includeDescendants: false }
            },
            target: { type: "team", id: "team-1" }
        },
        { id: "r3", conditions: {}, target: { type: "team", id: "team-2" } }
    ]
};

describe("assignmentToConfig: the client round trip (Review Focus 2)", () => {
    it("writes a stored config with modelId, a foreign folder type, unknown rule, condition and assignment keys back unchanged", () => {
        const value = StepAssignment.read(FULL).toValue();
        const written = StepAssignment.from(value).toConfig();
        const serialised = JSON.stringify(written);
        const parsed = JSON.parse(serialised);

        expect(written).toEqual(FULL);
        expect(parsed).toEqual(FULL);
    });

    it("never emits null for an absent condition and always emits the conditions object", () => {
        const value = StepAssignment.read(FULL).toValue();
        const written = StepAssignment.from(value).toConfig();
        const rules = written.rules as Record<string, unknown>[];

        expect(rules[2].conditions).toEqual({});
        expect(Object.keys(rules[1].conditions as Record<string, unknown>)).toEqual(["folder"]);
    });

    it("keeps an unknown strategy until the admin picks one", () => {
        const stored = { strategy: "weighted", allowManualPick: false, rules: [] };
        const value = StepAssignment.read(stored).toValue();

        const picked = StepAssignment.from({ ...value, strategy: "roundRobin" }).toConfig();

        expect(StepAssignment.from(value).toConfig()).toEqual(stored);
        expect(picked).toEqual({
            strategy: "roundRobin",
            allowManualPick: false,
            rules: []
        });
    });

    it("writes a missing strategy back as missing", () => {
        const stored = { allowManualPick: false, rules: [] };
        const value = StepAssignment.read(stored).toValue();

        expect(StepAssignment.from(value).toConfig()).toEqual(stored);
    });

    it("keeps a target of an unknown type until the admin picks one", () => {
        const stored = {
            strategy: "none",
            allowManualPick: false,
            rules: [{ id: "r1", conditions: {}, target: { type: "role", id: "role-1" } }]
        };
        const value = StepAssignment.read(stored).toValue();

        expect(StepAssignment.from(value).toConfig()).toEqual(stored);

        const picked = {
            ...value,
            rules: [{ ...value.rules[0], target: { type: "team" as const, id: "team-1" } }]
        };
        const written = StepAssignment.from(picked).toConfig();
        const rules = written.rules as Record<string, unknown>[];

        expect(rules[0].target).toEqual({ type: "team", id: "team-1" });
    });

    it("writes a malformed condition back unchanged and lets a picked value replace it", () => {
        const stored = {
            strategy: "none",
            allowManualPick: false,
            rules: [
                {
                    id: "r1",
                    conditions: { requesterUserId: 5 },
                    target: { type: "team", id: "team-1" }
                }
            ]
        };
        const value = StepAssignment.read(stored).toValue();

        expect(StepAssignment.from(value).toConfig()).toEqual(stored);

        const picked = { ...value, rules: [{ ...value.rules[0], requesterUserId: "user-1" }] };
        const rules = StepAssignment.from(picked).toConfig().rules as Record<string, unknown>[];

        expect(rules[0].conditions).toEqual({ requesterUserId: "user-1" });
    });

    it.each([
        ["a string", "everyone"],
        ["a list", ["a", "b"]],
        ["null", null]
    ])("writes conditions that are %s back unchanged (final wave 7)", (_name, conditions) => {
        const stored = {
            strategy: "none",
            allowManualPick: false,
            rules: [{ id: "r1", conditions, target: { type: "team", id: "team-1" } }]
        };

        const written = StepAssignment.read(stored).toConfig();

        expect(JSON.parse(JSON.stringify(written))).toEqual(stored);
    });

    it("lets a condition picked on a rule with conditions that were not an object replace them", () => {
        const stored = {
            strategy: "none",
            allowManualPick: false,
            rules: [{ id: "r1", conditions: "everyone", target: { type: "team", id: "team-1" } }]
        };
        const value = StepAssignment.read(stored).toValue();

        const picked = { ...value, rules: [{ ...value.rules[0], requesterUserId: "user-1" }] };
        const rules = StepAssignment.from(picked).toConfig().rules as Record<string, unknown>[];

        expect(rules[0].conditions).toEqual({ requesterUserId: "user-1" });
    });

    it.each([
        ["a string", "oops"],
        ["an object", { a: 1 }],
        ["null", null]
    ])("writes a `rules` value that is %s back unchanged (final wave 7)", (_name, rules) => {
        const stored = { strategy: "none", allowManualPick: false, rules };

        const written = StepAssignment.read(stored).toConfig();

        expect(JSON.parse(JSON.stringify(written))).toEqual(stored);
    });

    it("writes rule entries that are not objects back at their positions", () => {
        const stored = {
            strategy: "none",
            allowManualPick: false,
            rules: [
                "junk",
                { id: "r1", conditions: {}, target: { type: "team", id: "team-1" } },
                null,
                7,
                { id: "r2", conditions: {}, target: { type: "team", id: "team-2" } }
            ]
        };

        const written = StepAssignment.read(stored).toConfig();

        expect(JSON.parse(JSON.stringify(written))).toEqual(stored);
    });

    it("replaces a `rules` value that is not a list once a rule is added", () => {
        const value = StepAssignment.read({
            strategy: "none",
            allowManualPick: false,
            rules: "oops"
        }).toValue();
        const added = { ...value, rules: [createRuleValue({ id: "r9" })] };
        const rules = StepAssignment.from(added).toConfig().rules as Record<string, unknown>[];

        expect(rules.map(rule => rule.id)).toEqual(["r9"]);
    });

    it("keeps the conditions the editor does not show when an editable one changes", () => {
        const value = StepAssignment.read(FULL).toValue();
        const edited = {
            ...value,
            rules: [
                { ...value.rules[0], requesterTeamId: null, folder: null },
                ...value.rules.slice(1)
            ]
        };
        const rules = StepAssignment.from(edited).toConfig().rules as Record<string, unknown>[];

        expect(rules[0].conditions).toEqual({
            requesterUserId: "user-1",
            modelId: "article",
            futureCondition: "x"
        });
        expect(rules[0].futureRuleKey).toBe(true);
    });

    it("keeps ids stable and the order of the rules", () => {
        const value = StepAssignment.read(FULL).toValue();
        const reversed = { ...value, rules: [...value.rules].reverse() };
        const rules = StepAssignment.from(reversed).toConfig().rules as Record<string, unknown>[];

        expect(rules.map(rule => rule.id)).toEqual(["r3", "r2", "r1"]);
    });
});

describe("assignmentToConfig: values built by the editor", () => {
    it("writes the default assignment as the review defaults", () => {
        const value = createAssignmentValue();

        expect(StepAssignment.from(value).toConfig()).toEqual({
            strategy: "none",
            allowManualPick: false,
            rules: []
        });
    });

    it("writes a new rule with a team target and no condition keys", () => {
        const value = createAssignmentValue({
            rules: [createRuleValue({ id: "r9", target: { type: "team", id: "team-1" } })]
        });

        expect(StepAssignment.from(value).toConfig().rules).toEqual([
            { id: "r9", conditions: {}, target: { type: "team", id: "team-1" } }
        ]);
    });

    it("omits the target of a rule that has none and nothing preserved", () => {
        const value = createAssignmentValue({
            rules: [createRuleValue({ id: "r9", target: null })]
        });

        expect(StepAssignment.from(value).toConfig().rules).toEqual([{ id: "r9", conditions: {} }]);
    });

    it("does not mutate the value it writes", () => {
        const value = StepAssignment.read(FULL).toValue();
        const before = JSON.stringify(value);

        StepAssignment.from(value).toConfig();

        expect(JSON.stringify(value)).toBe(before);
    });
});

describe("StepAssignment accessors", () => {
    it("exposes the strategy, the pick toggle and the rules of what it read", () => {
        const assignment = StepAssignment.read(STORED);

        expect(assignment.strategy).toBe("roundRobin");
        expect(assignment.allowManualPick).toBe(true);
        expect(assignment.rules.map(rule => rule.id)).toEqual(["r1", "r2"]);
        expect(assignment.unreadRules).toEqual([]);
    });

    it("lists the entries of `rules` that were not objects with their positions", () => {
        const assignment = StepAssignment.read({
            strategy: "none",
            allowManualPick: false,
            rules: ["junk", { id: "r1", conditions: {}, target: { type: "team", id: "team-1" } }]
        });

        expect(assignment.unreadRules).toEqual([{ index: 0, value: "junk" }]);
    });

    it("hands back the value it was built from", () => {
        const value = createAssignmentValue({ allowManualPick: true });

        expect(StepAssignment.from(value).toValue()).toEqual(value);
    });
});

describe("withEdits", () => {
    it("replaces the strategy, the pick toggle and the rules and keeps what the editor cannot show", () => {
        const assignment = StepAssignment.read(FULL);

        const edited = assignment.withEdits({
            strategy: "none",
            allowManualPick: false,
            rules: [createRuleValue({ id: "r9" })]
        });
        const written = edited.toConfig();

        expect(written.strategy).toBe("none");
        expect(written.allowManualPick).toBe(false);
        expect(written.futureAssignmentKey).toEqual({ nested: [1, 2] });
        expect((written.rules as Record<string, unknown>[]).map(rule => rule.id)).toEqual(["r9"]);
    });

    it("leaves the assignment it was called on unchanged", () => {
        const assignment = StepAssignment.read(FULL);
        const before = JSON.stringify(assignment.toConfig());

        assignment.withEdits({ strategy: "none", allowManualPick: false, rules: [] });

        expect(JSON.stringify(assignment.toConfig())).toBe(before);
    });
});
