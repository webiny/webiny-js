import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import { AI_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { AUTOMATION_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import type { AutomationDefinition } from "~/admin/editor/domain/types.js";
import type { EditorStepType } from "~/admin/editor/domain/types.js";
import { StepType } from "~/admin/domain/workflow/StepType.js";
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

interface Availability {
    addable: boolean;
    reason: string | null;
}

export class StepTypeOptions {
    private static readonly DESCRIPTIONS: Record<string, string> = {
        [REVIEW_STEP_TYPE]: "Members of the reviewing teams approve or reject the revision.",
        [AUTOMATION_STEP_TYPE]: "Runs an automation, e.g. sends a webhook.",
        [AI_STEP_TYPE]: "An AI model checks the content and approves or rejects it."
    };

    private static readonly AI_REASON = "Requires the AI Power-Ups licence.";

    private static readonly AUTOMATION_REASON_CMS = "No automations are available for this model.";

    private static readonly AUTOMATION_REASON_WB = "No automations are available for pages.";

    // The picker order: People, Automation, AI. A type the picker has no slot for follows, in the order returned.
    private static readonly PICKER_ORDER: string[] = [
        REVIEW_STEP_TYPE,
        AUTOMATION_STEP_TYPE,
        AI_STEP_TYPE
    ];

    /*
     * Every type from `listStepTypes`, in the picker order, with whether it can be added and why not
     * (R269, D122, D35, QBZ-97). Pure.
     */
    static of(params: StepTypeOptionsParams): StepTypeOption[] {
        const ordered = [...params.stepTypes].sort(
            (a, b) => StepTypeOptions.getPickerRank(a.type) - StepTypeOptions.getPickerRank(b.type)
        );
        return ordered.map(item => {
            const availability = StepTypeOptions.getAvailability(item, params);
            const description = StepTypeOptions.DESCRIPTIONS[item.type];

            return {
                type: item.type,
                label: StepType.from(item.type, params.stepTypes).label,
                description: description === undefined ? null : description,
                addable: availability.addable,
                reason: availability.reason
            };
        });
    }

    private static getAvailability(
        item: EditorStepType,
        params: StepTypeOptionsParams
    ): Availability {
        if (item.type === AI_STEP_TYPE) {
            const addable = StepType.from(AI_STEP_TYPE, params.stepTypes).isEditable();
            return { addable, reason: addable ? null : StepTypeOptions.AI_REASON };
        }
        if (item.type === AUTOMATION_STEP_TYPE) {
            const covering = params.automations.filter(definition => {
                return AutomationScope.from(definition.models).covers([params.namespace]);
            });
            const addable = item.available && covering.length > 0;
            const reason =
                params.appKind === "wb"
                    ? StepTypeOptions.AUTOMATION_REASON_WB
                    : StepTypeOptions.AUTOMATION_REASON_CMS;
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

    private static getPickerRank(type: string): number {
        const rank = StepTypeOptions.PICKER_ORDER.indexOf(type);
        if (rank === -1) {
            return StepTypeOptions.PICKER_ORDER.length;
        }
        return rank;
    }
}
