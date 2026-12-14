import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import { AI_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { AUTOMATION_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import type { AutomationDefinition } from "~/admin/editor/domain/types.js";
import type { EditorStepType } from "~/admin/editor/domain/types.js";
import { getStepTypeLabel } from "./getStepTypeLabel.js";
import { isAiEditable } from "./isAiEditable.js";
import { AutomationScope } from "~/shared/automation/AutomationScope.js";

export interface StepTypeOptionsParams {
    stepTypes: EditorStepType[];
    automations: AutomationDefinition[];
    // The workflow's model, e.g. `cms.article` or `wb.page`.
    namespace: string;
    appKind: WorkflowAppKind;
}

// Render-ready (R234): the type picker shows `label`, `description` and, when not addable, `reason`.
export interface StepTypeOption {
    type: string;
    label: string;
    description: string | null;
    addable: boolean;
    reason: string | null;
}

const DESCRIPTIONS: Record<string, string> = {
    [REVIEW_STEP_TYPE]: "Members of the reviewing teams approve or reject the revision.",
    [AUTOMATION_STEP_TYPE]: "Runs an automation, e.g. sends a webhook.",
    [AI_STEP_TYPE]: "An AI model checks the content and approves or rejects it."
};

const AI_REASON = "Requires the AI Power-Ups licence.";
const AUTOMATION_REASON_CMS = "No automations are available for this model.";
const AUTOMATION_REASON_WB = "No automations are available for pages.";

interface Availability {
    addable: boolean;
    reason: string | null;
}

function getAvailability(item: EditorStepType, params: StepTypeOptionsParams): Availability {
    if (item.type === AI_STEP_TYPE) {
        const addable = isAiEditable(params.stepTypes);
        return { addable, reason: addable ? null : AI_REASON };
    }
    if (item.type === AUTOMATION_STEP_TYPE) {
        const covering = params.automations.filter(definition => {
            return AutomationScope.from(definition.models).covers([params.namespace]);
        });
        const addable = item.available && covering.length > 0;
        const reason = params.appKind === "wb" ? AUTOMATION_REASON_WB : AUTOMATION_REASON_CMS;
        return { addable, reason: addable ? null : reason };
    }
    if (item.type === REVIEW_STEP_TYPE) {
        return {
            addable: item.available,
            reason: item.available ? null : item.unavailableReason
        };
    }
    // A type the editor has no form for is listed but never addable; no design copy exists for it.
    return { addable: false, reason: item.unavailableReason };
}

// The picker order: People, Automation, AI. A type the picker has no slot for follows, in the order returned.
const PICKER_ORDER: string[] = [REVIEW_STEP_TYPE, AUTOMATION_STEP_TYPE, AI_STEP_TYPE];

function getPickerRank(type: string): number {
    const rank = PICKER_ORDER.indexOf(type);
    if (rank === -1) {
        return PICKER_ORDER.length;
    }
    return rank;
}

/*
 * Every type from `listStepTypes`, in the picker order, with whether it can be added and why not
 * (R269, D122, D35, QBZ-97). Pure.
 */
export const getStepTypeOptions = (params: StepTypeOptionsParams): StepTypeOption[] => {
    const ordered = [...params.stepTypes].sort(
        (a, b) => getPickerRank(a.type) - getPickerRank(b.type)
    );
    return ordered.map(item => {
        const availability = getAvailability(item, params);
        const description = DESCRIPTIONS[item.type];

        return {
            type: item.type,
            label: getStepTypeLabel(item.type, params.stepTypes),
            description: description === undefined ? null : description,
            addable: availability.addable,
            reason: availability.reason
        };
    });
};
