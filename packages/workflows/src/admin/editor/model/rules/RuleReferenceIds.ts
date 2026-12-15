import { AUTOMATION_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import type { AutomationDefinition } from "~/admin/editor/domain/types.js";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import { readAssignment } from "~/admin/editor/model/assignment/readAssignment.js";
import type { RuleValue } from "~/admin/editor/model/assignment/RuleValue.js";
import { getTeamSettingKeys } from "~/admin/editor/model/getTeamSettingKeys.js";
import { getUserSettingKeys } from "~/admin/editor/model/getUserSettingKeys.js";
import { readAutomationConfig } from "~/admin/editor/model/readAutomationConfig.js";
import { readReviewConfig } from "~/admin/editor/model/readReviewConfig.js";

// A folder a rule holds: the id and the folder `type` it was saved with (`folderExists` needs it).
export interface RuleFolderRef {
    id: string;
    type: string;
}

// The distinct ids the rules of the open workflow reference (R298).
export class RuleReferenceIds {
    userIds: string[] = [];
    teamIds: string[] = [];
    folders: RuleFolderRef[] = [];

    /*
     * The users, teams and folders the rules of every People step reference, and the users of the
     * `ui: "user"` settings of the Automation steps, distinct and in step and rule order (R298). A
     * People step of an unavailable `review` row is not resolved (teams off, R290); an Automation step
     * does not depend on teams. The steps' own teams stay on the 9a path.
     */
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
            const config = readReviewConfig(step.config);
            const assignment = readAssignment(config.assignment);
            for (const rule of assignment.rules) {
                RuleReferenceIds.addRule(ids, rule);
            }
        }
        return ids;
    }

    /*
     * The distinct team ids of the People steps and of the `ui: "team"` settings of the Automation
     * steps, in step order, for one `listTeams({ ids })` call.
     */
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
            return readReviewConfig(step.config).teams;
        }
        if (step.type !== AUTOMATION_STEP_TYPE) {
            return [];
        }
        // A `ui: "team"` setting holds one team id (R271, R284); its keys come from the definition.
        const config = readAutomationConfig(step.config);
        const definition = automations.find(item => item.id === config.automationId);
        if (!definition) {
            return [];
        }
        const ids: string[] = [];
        for (const key of getTeamSettingKeys(definition.settingsSchema)) {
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

    // A `ui: "user"` setting holds one user id; its keys come from the step's definition (R271, R285).
    private static addAutomationUsers(
        ids: RuleReferenceIds,
        step: EditorStep,
        automations: AutomationDefinition[]
    ): void {
        const config = readAutomationConfig(step.config);
        const definition = automations.find(item => item.id === config.automationId);
        if (!definition) {
            return;
        }
        for (const key of getUserSettingKeys(definition.settingsSchema)) {
            const value = config.settings[key];
            if (typeof value === "string") {
                RuleReferenceIds.addUnique(ids.userIds, value);
            }
        }
    }
}
