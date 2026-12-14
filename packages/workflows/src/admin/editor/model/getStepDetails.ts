import { AI_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { AUTOMATION_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import type { AutomationDefinition, EditorStep } from "~/admin/editor/domain/types.js";
import { getAssignmentSummary } from "./getAssignmentSummary.js";
import { getReviewTeamNames } from "./getReviewTeamNames.js";
import { readAiConfig } from "./readAiConfig.js";
import { readAutomationConfig } from "./readAutomationConfig.js";
import { readReviewConfig } from "./readReviewConfig.js";
import type { StepContext } from "./StepContext.js";
import type { StepDetailRow } from "./StepDetailRow.js";

function getReviewDetails(step: EditorStep, context: StepContext): StepDetailRow[] {
    // Team names do not resolve while teams are off, so a step of an unavailable review row has none.
    if (!context.reviewAvailable) {
        return [];
    }
    const config = readReviewConfig(step.config);
    if (config.teams.length === 0) {
        return [];
    }
    const rows: StepDetailRow[] = [
        { label: "Reviewing teams", value: getReviewTeamNames(step, context).join(", ") }
    ];
    const assignment = getAssignmentSummary(step);
    if (assignment !== "") {
        rows.push({ label: "Assignment", value: assignment });
    }
    return rows;
}

function toDisplayValue(value: unknown): string {
    if (typeof value === "string") {
        return value;
    }
    if (typeof value === "number" || typeof value === "boolean") {
        return String(value);
    }
    return "";
}

// The definition's key setting as a row: the schema title (or the key) and the stored value.
function getKeySettingRow(
    definition: AutomationDefinition | undefined,
    settings: Record<string, unknown>
): StepDetailRow | null {
    if (definition === undefined || definition.keySetting === null) {
        return null;
    }
    const key = definition.keySetting;
    const stored = settings[key];
    const value = Array.isArray(stored)
        ? stored
              .map(toDisplayValue)
              .filter(item => item !== "")
              .join(", ")
        : toDisplayValue(stored);
    if (value === "") {
        return null;
    }
    const title = definition.settingsSchema?.properties?.[key]?.title;
    return { label: typeof title === "string" && title !== "" ? title : key, value };
}

function getAutomationDetails(step: EditorStep, context: StepContext): StepDetailRow[] {
    const config = readAutomationConfig(step.config);
    const definition = context.automations.find(item => item.id === config.automationId);
    const rows: StepDetailRow[] = [
        { label: "Automation", value: definition ? definition.name : config.automationId }
    ];
    const keyRow = getKeySettingRow(definition, config.settings);
    if (keyRow !== null) {
        rows.push(keyRow);
    }
    return rows;
}

function getAiDetails(step: EditorStep, context: StepContext): StepDetailRow[] {
    const config = readAiConfig(step.config);
    const rows: StepDetailRow[] = [];
    if (config.model !== "") {
        const models = context.aiModels;
        const model = models === null ? undefined : models.find(item => item.id === config.model);
        rows.push({ label: "Model", value: model ? model.name : config.model });
    }
    if (config.tools.length > 0) {
        const listed = context.aiTools;
        const names = config.tools.map(name => {
            const tool = listed === null ? undefined : listed.find(item => item.name === name);
            if (tool === undefined) {
                return name;
            }
            return tool.changesContent ? `${tool.label} (changes content)` : tool.label;
        });
        rows.push({ label: "Tools", value: names.join(", ") });
    }
    return rows;
}

/*
 * The key and value rows in the expanded body of a step card: People `Reviewing teams` and
 * `Assignment`, AI `Model` and `Tools`, Automation `Automation` and, when its settings hold one,
 * the definition's key setting under its schema title. A row without a value is left out; a type the editor has no form for has none. Pure.
 */
export const getStepDetails = (step: EditorStep, context: StepContext): StepDetailRow[] => {
    if (step.type === REVIEW_STEP_TYPE) {
        return getReviewDetails(step, context);
    }
    if (step.type === AUTOMATION_STEP_TYPE) {
        return getAutomationDetails(step, context);
    }
    if (step.type === AI_STEP_TYPE) {
        return getAiDetails(step, context);
    }
    return [];
};
