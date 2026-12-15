import { AUTOMATION_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import type { AutomationDefinition } from "~/admin/editor/domain/types.js";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import { StepAssignment } from "~/admin/editor/model/assignment/StepAssignment.js";
import type { RuleValue } from "~/admin/editor/model/assignment/RuleValue.js";
import { SettingsSchema } from "~/admin/editor/model/SettingsSchema.js";
import { AutomationConfig } from "~/admin/editor/model/AutomationConfig.js";
import { ReviewConfig } from "~/admin/editor/model/ReviewConfig.js";

export interface RuleFolderRef {
    id: string;
    type: string;
}

export class RuleReferenceIds {
    userIds: string[] = [];
    teamIds: string[] = [];
    folders: RuleFolderRef[] = [];

    static collect(
        steps: EditorStep[],
        reviewAvailable: boolean,
        automations: AutomationDefinition[]
    ): RuleReferenceIds {
        const ids = new RuleReferenceIds();
        for (const step of steps) {
            if (step.type === AUTOMATION_STEP_TYPE) {
                RuleReferenceIds.addAutomationUsers(ids, step, automations);
            }
            if (step.type !== REVIEW_STEP_TYPE || !reviewAvailable) {
                continue;
            }
            const config = ReviewConfig.read(step.config);
            const assignment = StepAssignment.read(config.assignment);
            for (const rule of assignment.rules) {
                RuleReferenceIds.addRule(ids, rule);
            }
        }
        return ids;
    }

    static collectTeamIds(steps: EditorStep[], automations: AutomationDefinition[]): string[] {
        const ids: string[] = [];
        for (const step of steps) {
            for (const id of RuleReferenceIds.getStepTeamIds(step, automations)) {
                if (!ids.includes(id)) {
                    ids.push(id);
                }
            }
        }
        return ids;
    }

    private static getStepTeamIds(step: EditorStep, automations: AutomationDefinition[]): string[] {
        if (step.type === REVIEW_STEP_TYPE) {
            return ReviewConfig.read(step.config).teams;
        }
        if (step.type !== AUTOMATION_STEP_TYPE) {
            return [];
        }
        const config = AutomationConfig.read(step.config);
        const definition = automations.find(item => item.id === config.automationId);
        if (!definition) {
            return [];
        }
        const ids: string[] = [];
        for (const key of SettingsSchema.read(definition.settingsSchema).teamKeys()) {
            const value = config.settings[key];
            if (typeof value === "string" && value !== "") {
                ids.push(value);
            }
        }
        return ids;
    }

    private static addUnique(list: string[], id: string | null): void {
        if (id !== null && id !== "" && !list.includes(id)) {
            list.push(id);
        }
    }

    private static addRule(ids: RuleReferenceIds, rule: RuleValue): void {
        RuleReferenceIds.addUnique(ids.userIds, rule.requesterUserId);
        RuleReferenceIds.addUnique(ids.teamIds, rule.requesterTeamId);

        const target = rule.target;
        if (target !== null && target.type === "user") {
            RuleReferenceIds.addUnique(ids.userIds, target.id);
        }
        if (target !== null && target.type === "team") {
            RuleReferenceIds.addUnique(ids.teamIds, target.id);
        }

        const folder = rule.folder;
        if (folder !== null && !ids.folders.some(item => item.id === folder.id)) {
            ids.folders.push({ id: folder.id, type: folder.type });
        }
    }

    private static addAutomationUsers(
        ids: RuleReferenceIds,
        step: EditorStep,
        automations: AutomationDefinition[]
    ): void {
        const config = AutomationConfig.read(step.config);
        const definition = automations.find(item => item.id === config.automationId);
        if (!definition) {
            return;
        }
        for (const key of SettingsSchema.read(definition.settingsSchema).userKeys()) {
            const value = config.settings[key];
            if (typeof value === "string") {
                RuleReferenceIds.addUnique(ids.userIds, value);
            }
        }
    }
}
