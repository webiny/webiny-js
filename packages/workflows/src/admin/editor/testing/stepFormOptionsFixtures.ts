import type { RuleReferenceEntries } from "~/admin/editor/testing/ruleFixtures.js";
import { createRuleReferences } from "~/admin/editor/testing/ruleFixtures.js";
import { createEmptyStepFormOptions } from "~/admin/editor/presentation/stepForm/createEmptyStepFormOptions.js";
import type { StepFormAssignmentOptions } from "~/admin/editor/presentation/stepForm/StepFormOptions.js";
import type { StepFormFoldersOptions } from "~/admin/editor/presentation/stepForm/StepFormOptions.js";
import type { StepFormListState } from "~/admin/editor/presentation/stepForm/StepFormOptions.js";
import type { StepFormReferencesOptions } from "~/admin/editor/presentation/stepForm/StepFormOptions.js";
import type { StepFormRuleErrorsOptions } from "~/admin/editor/presentation/stepForm/StepFormOptions.js";
import type { StepFormRuleIssuesOptions } from "~/admin/editor/presentation/stepForm/StepFormOptions.js";
import type { StepFormTargetMembersOptions } from "~/admin/editor/presentation/stepForm/StepFormOptions.js";
import type { StepFormUsersOptions } from "~/admin/editor/presentation/stepForm/StepFormOptions.js";

export const createAssignmentSlice = (
    overrides: Partial<StepFormAssignmentOptions> = {}
): StepFormAssignmentOptions => {
    return { ...createEmptyStepFormOptions().assignment, ...overrides };
};

export const createUsersSlice = (
    overrides: Partial<StepFormUsersOptions> = {}
): StepFormUsersOptions => {
    return { ...createEmptyStepFormOptions().users, ...overrides };
};

export const createTargetMembersSlice = (
    overrides: Partial<StepFormTargetMembersOptions> = {}
): StepFormTargetMembersOptions => {
    return { ...createEmptyStepFormOptions().targetMembers, ...overrides };
};

export const createFoldersSlice = (
    overrides: Partial<StepFormFoldersOptions> = {}
): StepFormFoldersOptions => {
    return { ...createEmptyStepFormOptions().folders, ...overrides };
};

// The resolved references from `createRuleReferences` entries, and the resolution state on top.
export const createReferencesSlice = (
    entries: RuleReferenceEntries = {},
    state: Partial<StepFormListState> = {}
): StepFormReferencesOptions => {
    return {
        ...createEmptyStepFormOptions().references,
        references: createRuleReferences(entries),
        ...state
    };
};

export const createRuleErrorsSlice = (
    overrides: Partial<StepFormRuleErrorsOptions> = {}
): StepFormRuleErrorsOptions => {
    return { ...createEmptyStepFormOptions().ruleErrors, ...overrides };
};

export const createRuleIssuesSlice = (
    overrides: Partial<StepFormRuleIssuesOptions> = {}
): StepFormRuleIssuesOptions => {
    return { ...createEmptyStepFormOptions().ruleIssues, ...overrides };
};
