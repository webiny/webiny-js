// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createPickerOption } from "~/admin/editor/testing/createPickerOption.js";
import { createWorkflowUserSummary } from "~/admin/editor/testing/editorFixtures.js";
import { createReferenceLabel } from "~/admin/editor/testing/ruleFixtures.js";
import { createUserOptions } from "~/admin/editor/testing/fakeReferenceOptionsPresenter.js";
import { createReferencesFixture } from "~/admin/editor/testing/ruleFixtures.js";
import { RuleTargetOption } from "./RuleTargetOption.js";
import type { RuleTargetOptionsParams } from "./RuleTargetOption.js";

const TEAM_NAMES = new Map([
    ["team-1", "Legal"],
    ["team-2", "Marketing"]
]);

const IVAN = createWorkflowUserSummary({
    id: "user-1",
    displayName: "Ivan Horvat",
    teamIds: ["team-1"]
});

const ANA = createWorkflowUserSummary({
    id: "user-2",
    displayName: "Ana Kovač",
    teamIds: ["team-1", "team-2"]
});

const createParams = (
    overrides: Partial<RuleTargetOptionsParams> = {}
): RuleTargetOptionsParams => {
    return {
        stepTeamIds: ["team-1", "team-2"],
        teamNames: TEAM_NAMES,
        members: createUserOptions({ items: [IVAN, ANA] }),
        target: null,
        ...createReferencesFixture(),
        ...overrides
    };
};

describe("getRuleTargetOptions: the list (R307)", () => {
    it("lists one team pool per reviewing team, then the members with their team names", () => {
        const { options } = RuleTargetOption.options(createParams());

        expect(options).toEqual([
            createPickerOption({ id: "team:team-1", label: "Legal team pool", icon: null }),
            createPickerOption({ id: "team:team-2", label: "Marketing team pool", icon: null }),
            createPickerOption({
                id: "user:user-1",
                label: "Ivan Horvat",
                description: "Legal",
                icon: null
            }),
            createPickerOption({
                id: "user:user-2",
                label: "Ana Kovač",
                description: "Legal, Marketing",
                icon: null
            })
        ]);
    });

    it("names a team pool with Unknown item when its team name is not known", () => {
        const { options } = RuleTargetOption.options(
            createParams({ stepTeamIds: ["team-9"], members: createUserOptions() })
        );

        expect(options[0].label).toBe("Unknown item team pool");
    });

    it("lists no pool for a step with no teams and selects nothing for no target", () => {
        const result = RuleTargetOption.options(
            createParams({ stepTeamIds: [], members: createUserOptions() })
        );

        expect(result).toEqual({ options: [], selected: null });
    });
});

describe("getRuleTargetOptions: a saved team target", () => {
    it("selects the pool of a reviewing team", () => {
        const { selected } = RuleTargetOption.options(
            createParams({ target: { type: "team", id: "team-2" } })
        );

        expect(selected).toEqual(
            createPickerOption({ id: "team:team-2", label: "Marketing team pool", icon: null })
        );
    });

    it("lists a team outside the reviewing teams as {Name} (not in reviewing teams)", () => {
        const references = createReferencesFixture({
            teams: [createReferenceLabel({ id: "team-3", label: "Press" })]
        });

        const { selected, options } = RuleTargetOption.options(
            createParams({ target: { type: "team", id: "team-3" }, ...references })
        );

        expect(selected).toEqual(
            createPickerOption({
                id: "team:team-3",
                label: "Press (not in reviewing teams)",
                icon: null
            })
        );
        expect(options.map(option => option.id)).not.toContain("team:team-3");
    });

    it("shows a deleted team as muted Deleted team", () => {
        const references = createReferencesFixture({
            teams: [createReferenceLabel({ id: "team-9", label: "Deleted team", state: "deleted" })]
        });

        const { selected } = RuleTargetOption.options(
            createParams({ target: { type: "team", id: "team-9" }, ...references })
        );

        expect(selected).toEqual(
            createPickerOption({
                id: "team:team-9",
                label: "Deleted team",
                muted: true,
                icon: "group_off"
            })
        );
    });

    it("shows a deleted team as Deleted team even while its id is still in the step's teams (Q59.1)", () => {
        const references = createReferencesFixture({
            teams: [createReferenceLabel({ id: "team-2", label: "Deleted team", state: "deleted" })]
        });

        const { selected, options } = RuleTargetOption.options(
            createParams({ target: { type: "team", id: "team-2" }, ...references })
        );

        expect(selected).toEqual(
            createPickerOption({
                id: "team:team-2",
                label: "Deleted team",
                muted: true,
                icon: "group_off"
            })
        );
        expect(options.map(option => option.id)).not.toContain("team:team-2");
    });

    it("shows the neutral Searching label while an outside team is unresolved, and nothing once it settled", () => {
        const target = { type: "team", id: "team-3" } as const;

        const loading = RuleTargetOption.options(
            createParams({ target, ...createReferencesFixture({}, { loading: true }) })
        );
        const settled = RuleTargetOption.options(createParams({ target }));

        expect(loading.selected).toEqual(
            createPickerOption({ id: "team:team-3", label: "Searching…", muted: true })
        );
        expect(settled.selected).toBeNull();
    });
});

describe("getRuleTargetOptions: a saved user target", () => {
    it("selects a listed member as listed", () => {
        const { selected } = RuleTargetOption.options(
            createParams({ target: { type: "user", id: "user-2" } })
        );

        expect(selected).toEqual(
            createPickerOption({
                id: "user:user-2",
                label: "Ana Kovač",
                description: "Legal, Marketing",
                icon: null
            })
        );
    });

    it("lists a known user whose teams left the reviewing teams as {Name} (not in reviewing teams)", () => {
        const left = createWorkflowUserSummary({
            id: "user-3",
            displayName: "Luka Perić",
            teamIds: ["team-9"]
        });
        const members = createUserOptions({ items: [IVAN], selected: [left] });

        const { selected } = RuleTargetOption.options(
            createParams({ members, target: { type: "user", id: "user-3" } })
        );

        expect(selected?.id).toBe("user:user-3");
        expect(selected?.label).toBe("Luka Perić (not in reviewing teams)");
    });

    it("keeps the mark when the member search still lists a target who left the reviewing teams", () => {
        const left = createWorkflowUserSummary({
            id: "user-3",
            displayName: "Luka Perić",
            teamIds: ["team-9"]
        });
        const listed = createWorkflowUserSummary({
            id: "user-3",
            displayName: "Luka Perić",
            teamIds: ["team-1"]
        });
        const members = createUserOptions({ items: [IVAN, listed], selected: [left] });

        const { options, selected } = RuleTargetOption.options(
            createParams({ members, target: { type: "user", id: "user-3" } })
        );

        const option = options.find(item => item.id === "user:user-3");
        expect(selected?.label).toBe("Luka Perić (not in reviewing teams)");
        expect(option?.label).toBe("Luka Perić (not in reviewing teams)");
    });

    it("resolves a user nobody listed through the references and flags it by its known teams", () => {
        const references = createReferencesFixture({
            users: [createReferenceLabel({ id: "user-4", label: "Maja Kos" })],
            userTeamIds: { "user-4": ["team-9"] }
        });

        const { selected } = RuleTargetOption.options(
            createParams({ ...references, target: { type: "user", id: "user-4" } })
        );

        expect(selected).toEqual(
            createPickerOption({
                id: "user:user-4",
                label: "Maja Kos (not in reviewing teams)",
                icon: null
            })
        );
    });

    it("does not flag a resolved user whose teams are unknown or include a reviewing team", () => {
        const references = createReferencesFixture({
            users: [
                createReferenceLabel({ id: "user-4", label: "Maja Kos" }),
                createReferenceLabel({ id: "user-5", label: "Tin Babić" })
            ],
            userTeamIds: { "user-5": ["team-2"] }
        });

        const unknownTeams = RuleTargetOption.options(
            createParams({ ...references, target: { type: "user", id: "user-4" } })
        );
        const inTeam = RuleTargetOption.options(
            createParams({ ...references, target: { type: "user", id: "user-5" } })
        );

        expect(unknownTeams.selected?.label).toBe("Maja Kos");
        expect(inTeam.selected?.label).toBe("Tin Babić");
    });

    it("shows a deleted user as muted Deleted user", () => {
        const references = createReferencesFixture({
            users: [createReferenceLabel({ id: "user-9", label: "Deleted user", state: "deleted" })]
        });

        const { selected } = RuleTargetOption.options(
            createParams({ ...references, target: { type: "user", id: "user-9" } })
        );

        expect(selected).toEqual(
            createPickerOption({
                id: "user:user-9",
                label: "Deleted user",
                muted: true,
                icon: "person_off"
            })
        );
    });

    it("shows the neutral Searching label while an unlisted user is unresolved or the lookup failed, and nothing once it settled", () => {
        const target = { type: "user", id: "user-8" } as const;

        const loading = RuleTargetOption.options(
            createParams({ target, ...createReferencesFixture({}, { loading: true }) })
        );
        const failed = RuleTargetOption.options(
            createParams({ target, ...createReferencesFixture({}, { failed: true }) })
        );
        const settled = RuleTargetOption.options(createParams({ target }));

        const expected = createPickerOption({
            id: "user:user-8",
            label: "Searching…",
            muted: true
        });
        expect(loading.selected).toEqual(expected);
        expect(failed.selected).toEqual(expected);
        expect(settled.selected).toBeNull();
    });
});

describe("getRuleTargetOptions: what the editor does not show (Q50)", () => {
    it("lists no Unavailable note and no read-access warning on any option", () => {
        const { options } = RuleTargetOption.options(createParams());

        for (const option of options) {
            expect(option.warning).toBeNull();
            expect(option.description ?? "").not.toMatch(/unavailable|excluded|can't read/i);
        }
    });
});

describe("rule target option ids (R307)", () => {
    it("writes the type and the id", () => {
        expect(RuleTargetOption.toId({ type: "user", id: "user-1" })).toBe("user:user-1");
        expect(RuleTargetOption.toId({ type: "team", id: "team-1" })).toBe("team:team-1");
    });

    it("reads back what it wrote", () => {
        expect(RuleTargetOption.parse("user:user-1")).toEqual({ type: "user", id: "user-1" });
        expect(RuleTargetOption.parse("team:team-1")).toEqual({ type: "team", id: "team-1" });
    });

    it("splits at the first colon only, so an id may contain one", () => {
        expect(RuleTargetOption.parse("user:a:b")).toEqual({ type: "user", id: "a:b" });
    });

    it("is null for a type that is not user or team, an empty id and a value with no colon", () => {
        expect(RuleTargetOption.parse("group:1")).toBeNull();
        expect(RuleTargetOption.parse("user:")).toBeNull();
        expect(RuleTargetOption.parse("user")).toBeNull();
        expect(RuleTargetOption.parse("")).toBeNull();
    });
});
