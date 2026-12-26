import type { AssignmentValue } from "~/admin/editor/model/assignment/AssignmentValue.js";
import type { RuleValue } from "~/admin/editor/model/assignment/RuleValue.js";
import type { ReferenceLabel } from "~/admin/editor/model/rules/ReferenceLabel.js";
import type { ReferencesStatus } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import { RuleReferences } from "~/admin/editor/model/rules/RuleReferences.js";

export const createRuleValue = (overrides: Partial<RuleValue> = {}): RuleValue => {
    return {
        id: "rule-1",
        requesterUserId: null,
        requesterTeamId: null,
        folder: null,
        target: { type: "team", id: "team-1" },
        preserved: {},
        ...overrides
    };
};

export const createAssignmentValue = (
    overrides: Partial<AssignmentValue> = {}
): AssignmentValue => {
    return {
        strategy: "none",
        allowManualPick: false,
        rules: [],
        preserved: {},
        ...overrides
    };
};

export const createReferenceLabel = (overrides: Partial<ReferenceLabel> = {}): ReferenceLabel => {
    return { id: "user-1", label: "Ivan Horvat", state: "found", ...overrides };
};

export interface RuleReferenceEntries {
    users?: ReferenceLabel[];
    teams?: ReferenceLabel[];
    folders?: ReferenceLabel[];
    userTeamIds?: Record<string, string[]>;
}

export const createRuleReferences = (entries: RuleReferenceEntries = {}): RuleReferences => {
    const users = entries.users ?? [];
    const teams = entries.teams ?? [];
    const folders = entries.folders ?? [];
    const userTeamIds = entries.userTeamIds ?? {};

    const userTeamEntries = Object.entries(userTeamIds);

    return RuleReferences.create({
        users: new Map<string, ReferenceLabel>(users.map(item => [item.id, item])),
        teams: new Map<string, ReferenceLabel>(teams.map(item => [item.id, item])),
        folders: new Map<string, ReferenceLabel>(folders.map(item => [item.id, item])),
        userTeamIds: new Map<string, string[]>(userTeamEntries)
    });
};

export interface ReferencesFixture {
    references: RuleReferences;
    referencesStatus: ReferencesStatus;
}

export const createReferencesFixture = (
    entries: RuleReferenceEntries = {},
    status: Partial<ReferencesStatus> = {}
): ReferencesFixture => {
    return {
        references: createRuleReferences(entries),
        referencesStatus: { loading: false, failed: false, ...status }
    };
};
