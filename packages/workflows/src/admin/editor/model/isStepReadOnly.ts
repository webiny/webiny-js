import { AI_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { AUTOMATION_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import type { EditorStepType } from "~/admin/editor/domain/types.js";
import { isAiEditable } from "./isAiEditable.js";
import { isReviewAvailable } from "./isReviewAvailable.js";

const KNOWN_TYPES: string[] = [REVIEW_STEP_TYPE, AUTOMATION_STEP_TYPE, AI_STEP_TYPE];

/*
 * A step of a type the editor has no form for, an AI step while the AI editor does not exist and
 * a People step while teams are off are shown read-only and saved unchanged (R270, R275, R309).
 * Move and delete stay enabled (QBZ-47).
 */
export const isStepReadOnly = (step: EditorStep, stepTypes: EditorStepType[]): boolean => {
    if (!KNOWN_TYPES.includes(step.type)) {
        return true;
    }
    if (step.type === REVIEW_STEP_TYPE) {
        return !isReviewAvailable(stepTypes);
    }
    return step.type === AI_STEP_TYPE && !isAiEditable(stepTypes);
};
