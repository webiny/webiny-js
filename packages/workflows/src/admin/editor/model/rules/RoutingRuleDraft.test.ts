// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { RoutingRuleDraft } from "./RoutingRuleDraft.js";
import { StepAssignment } from "../assignment/StepAssignment.js";
import { afterEach } from "vitest";
import { vi } from "vitest";
import { createReferenceLabel } from "~/admin/editor/testing/ruleFixtures.js";
import { createRuleReferences } from "~/admin/editor/testing/ruleFixtures.js";
import { createRuleValue } from "~/admin/editor/testing/ruleFixtures.js";

describe("createRule", () => {
    it("targets the pool of the first reviewing team and has no condition", () => {
        const rule = RoutingRuleDraft.create(["team-2", "team-1"], []);

        expect(rule).toEqual({
            id: rule.id,
            requesterUserId: null,
            requesterTeamId: null,
            folder: null,
            target: { type: "team", id: "team-2" },
            preserved: {}
        });
    });

    it("has no target when the step has no teams", () => {
        const rule = RoutingRuleDraft.create([], []);

        expect(rule.target).toBeNull();
    });

    it("creates an id that is not among the existing ones", () => {
        const first = RoutingRuleDraft.create(["team-1"], []);
        const second = RoutingRuleDraft.create(["team-1"], [first.id]);

        expect(first.id).toMatch(/^r[a-z0-9]{12}$/);
        expect(second.id).not.toBe(first.id);
    });
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("createRuleId", () => {
    it("is an r followed by 12 lowercase alphanumeric characters", () => {
        for (let index = 0; index < 50; index++) {
            expect(RoutingRuleDraft.newId([])).toMatch(/^r[a-z0-9]{12}$/);
        }
    });

    it("is unique across a growing list of existing ids", () => {
        const ids: string[] = [];
        for (let index = 0; index < 200; index++) {
            ids.push(RoutingRuleDraft.newId(ids));
        }

        expect(new Set(ids).size).toBe(200);
    });

    it("retries when the first candidate is already taken", () => {
        const random = vi.spyOn(Math, "random");
        for (let index = 0; index < 12; index++) {
            random.mockReturnValueOnce(0);
        }
        random.mockReturnValue(0.5);

        const id = RoutingRuleDraft.newId(["raaaaaaaaaaaa"]);

        expect(id).toBe("rssssssssssss");
    });
});

const references = createRuleReferences({
    users: [
        createReferenceLabel({ id: "user-iv", label: "Ivan Horvat" }),
        createReferenceLabel({ id: "user-gone", label: "Deleted user", state: "deleted" })
    ],
    teams: [
        createReferenceLabel({ id: "team-m", label: "Marketing" }),
        createReferenceLabel({ id: "team-l", label: "Legal" }),
        createReferenceLabel({ id: "team-gone", label: "Deleted team", state: "deleted" })
    ],
    folders: [
        createReferenceLabel({ id: "f1", label: "/Campaigns" }),
        createReferenceLabel({ id: "f9", label: "Restricted folder", state: "restricted" }),
        createReferenceLabel({ id: "fx", label: "Deleted folder", state: "deleted" })
    ]
});

describe("describeRule: the design's summary", () => {
    it("reads the design example", () => {
        const rule = createRuleValue({
            requesterTeamId: "team-m",
            folder: { id: "f1", type: "cms:article", includeDescendants: true },
            target: { type: "user", id: "user-iv" }
        });

        expect(RoutingRuleDraft.from(rule).describe(references)).toBe(
            "If requester is in Marketing and content is in /Campaigns (incl. subfolders) → Ivan Horvat"
        );
    });

    it("says Always for a rule without conditions and names a team pool target", () => {
        const rule = createRuleValue({ target: { type: "team", id: "team-l" } });

        expect(RoutingRuleDraft.from(rule).describe(references)).toBe("Always → Legal team pool");
    });

    it("joins the three conditions in the order requester, team, folder", () => {
        const rule = createRuleValue({
            requesterUserId: "user-iv",
            requesterTeamId: "team-m",
            folder: { id: "f1", type: "cms:article", includeDescendants: false },
            target: { type: "team", id: "team-l" }
        });

        expect(RoutingRuleDraft.from(rule).describe(references)).toBe(
            "If requester is Ivan Horvat and requester is in Marketing and content is in /Campaigns → Legal team pool"
        );
    });

    it("says (no target) for a rule without a target", () => {
        expect(RoutingRuleDraft.from(createRuleValue({ target: null })).describe(references)).toBe(
            "Always → (no target)"
        );
    });

    it("names a deleted folder and a restricted folder as the design does", () => {
        const deleted = createRuleValue({
            folder: { id: "fx", type: "cms:article", includeDescendants: false },
            target: { type: "team", id: "team-l" }
        });
        const restricted = createRuleValue({
            folder: { id: "f9", type: "cms:article", includeDescendants: true },
            target: { type: "team", id: "team-l" }
        });

        expect(RoutingRuleDraft.from(deleted).describe(references)).toBe(
            "If content is in a deleted folder → Legal team pool"
        );
        expect(RoutingRuleDraft.from(restricted).describe(references)).toBe(
            "If content is in a restricted folder (incl. subfolders) → Legal team pool"
        );
    });

    it("shows the Deleted labels of a deleted user and team", () => {
        const rule = createRuleValue({
            requesterUserId: "user-gone",
            requesterTeamId: "team-gone",
            target: { type: "user", id: "user-gone" }
        });

        expect(RoutingRuleDraft.from(rule).describe(references)).toBe(
            "If requester is Deleted user and requester is in Deleted team → Deleted user"
        );
    });

    it("says Unknown item for a reference that is not resolved", () => {
        const rule = createRuleValue({
            requesterUserId: "user-new",
            target: { type: "user", id: "user-new" }
        });

        expect(RoutingRuleDraft.from(rule).describe(references)).toBe(
            "If requester is Unknown item → Unknown item"
        );
    });
});

describe("describeRule: a folder that is not resolved", () => {
    it("says Unknown item for a folder condition that is not resolved yet", () => {
        const rule = createRuleValue({
            folder: { id: "f-new", type: "cms:article", includeDescendants: false },
            target: { type: "team", id: "team-l" }
        });

        expect(RoutingRuleDraft.from(rule).describe(references)).toBe(
            "If content is in Unknown item → Legal team pool"
        );
    });
});

describe("describeRule: conditions the editor cannot show", () => {
    it("appends and other conditions after the editable conditions", () => {
        const rule = createRuleValue({
            requesterTeamId: "team-m",
            target: { type: "user", id: "user-iv" },
            preserved: { conditions: { modelId: "article" } }
        });

        expect(RoutingRuleDraft.from(rule).describe(references)).toBe(
            "If requester is in Marketing and other conditions → Ivan Horvat"
        );
    });

    it("says If other conditions match for a rule with only a modelId condition", () => {
        const rule = createRuleValue({
            target: { type: "team", id: "team-l" },
            preserved: { conditions: { modelId: "article" } }
        });

        expect(RoutingRuleDraft.from(rule).describe(references)).toBe(
            "If other conditions match → Legal team pool"
        );
    });

    it("does not count a preserved rule key as a condition", () => {
        const rule = createRuleValue({
            target: { type: "team", id: "team-l" },
            preserved: { futureRuleKey: true }
        });

        expect(RoutingRuleDraft.from(rule).describe(references)).toBe("Always → Legal team pool");
    });
});

describe("describeRule: a target outside the reviewing teams", () => {
    const withTeams = createRuleReferences({
        users: [
            createReferenceLabel({ id: "user-mb", label: "Marko Babić" }),
            createReferenceLabel({ id: "user-iv", label: "Ivan Horvat" })
        ],
        teams: [
            createReferenceLabel({ id: "team-m", label: "Marketing" }),
            createReferenceLabel({ id: "team-l", label: "Legal" })
        ],
        userTeamIds: { "user-mb": ["team-l"], "user-iv": ["team-m"] }
    });

    it("marks a person who is no longer in the reviewing teams, as the design does", () => {
        const rule = createRuleValue({ target: { type: "user", id: "user-mb" } });

        expect(RoutingRuleDraft.from(rule).describe(withTeams, ["team-m"])).toBe(
            "Always → Marko Babić (not in reviewing teams)"
        );
        expect(RoutingRuleDraft.from(rule).describe(withTeams, ["team-l"])).toBe(
            "Always → Marko Babić"
        );
    });

    it("marks a team pool outside the reviewing teams", () => {
        const rule = createRuleValue({ target: { type: "team", id: "team-l" } });

        expect(RoutingRuleDraft.from(rule).describe(withTeams, ["team-m"])).toBe(
            "Always → Legal team pool (not in reviewing teams)"
        );
    });

    it("does not mark anything without the step's teams", () => {
        const rule = createRuleValue({ target: { type: "user", id: "user-mb" } });

        expect(RoutingRuleDraft.from(rule).describe(withTeams)).toBe("Always → Marko Babić");
    });
});

const teamReferences = createRuleReferences({
    users: [
        createReferenceLabel({ id: "user-mb", label: "Marko Babić" }),
        createReferenceLabel({ id: "user-nt", label: "No teams known" }),
        createReferenceLabel({ id: "user-gone", label: "Deleted user", state: "deleted" })
    ],
    teams: [
        createReferenceLabel({ id: "team-l", label: "Legal" }),
        createReferenceLabel({ id: "team-gone", label: "Deleted team", state: "deleted" })
    ],
    userTeamIds: { "user-mb": ["team-l"], "user-gone": [] }
});

describe("isTargetOutsideTeams", () => {
    it("flags a found user whose known teams are not reviewing teams", () => {
        const target = { type: "user" as const, id: "user-mb" };

        expect(RoutingRuleDraft.isTargetOutsideTeams(target, ["team-m"], teamReferences)).toBe(
            true
        );
        expect(RoutingRuleDraft.isTargetOutsideTeams(target, ["team-l"], teamReferences)).toBe(
            false
        );
    });

    it("does not flag a user with unknown teams, a deleted user or an unresolved one", () => {
        expect(
            RoutingRuleDraft.isTargetOutsideTeams(
                { type: "user", id: "user-nt" },
                [],
                teamReferences
            )
        ).toBe(false);
        expect(
            RoutingRuleDraft.isTargetOutsideTeams(
                { type: "user", id: "user-gone" },
                [],
                teamReferences
            )
        ).toBe(false);
        expect(
            RoutingRuleDraft.isTargetOutsideTeams(
                { type: "user", id: "user-x" },
                [],
                teamReferences
            )
        ).toBe(false);
    });

    it("flags a found team that is not a reviewing team, never a deleted one", () => {
        expect(
            RoutingRuleDraft.isTargetOutsideTeams(
                { type: "team", id: "team-l" },
                ["team-m"],
                teamReferences
            )
        ).toBe(true);
        expect(
            RoutingRuleDraft.isTargetOutsideTeams(
                { type: "team", id: "team-l" },
                ["team-l"],
                teamReferences
            )
        ).toBe(false);
        expect(
            RoutingRuleDraft.isTargetOutsideTeams(
                { type: "team", id: "team-gone" },
                [],
                teamReferences
            )
        ).toBe(false);
    });
});

describe("hasPreservedConditions", () => {
    it("is true when a condition the editor cannot show is preserved", () => {
        const rule = createRuleValue({ preserved: { conditions: { modelId: "article" } } });

        expect(RoutingRuleDraft.from(rule).hasPreservedConditions()).toBe(true);
    });

    it("is true when the stored conditions were not an object", () => {
        const read = StepAssignment.read({
            rules: [{ id: "r1", conditions: "everyone", target: { type: "team", id: "t" } }]
        });

        expect(RoutingRuleDraft.from(read.rules[0]).hasPreservedConditions()).toBe(true);
    });

    it("is false for no preserved keys, for preserved rule keys only and for an empty conditions record", () => {
        const plain = createRuleValue();
        const ruleKeysOnly = createRuleValue({ preserved: { futureRuleKey: 1 } });
        const emptyConditions = createRuleValue({ preserved: { conditions: {} } });

        expect(RoutingRuleDraft.from(plain).hasPreservedConditions()).toBe(false);
        expect(RoutingRuleDraft.from(ruleKeysOnly).hasPreservedConditions()).toBe(false);
        expect(RoutingRuleDraft.from(emptyConditions).hasPreservedConditions()).toBe(false);
    });
});
