import { AI_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { AUTOMATION_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import type { StepKind } from "./abstractions.js";

export const getStepKind = (type: string): StepKind => {
    if (type === REVIEW_STEP_TYPE) {
        return "review";
    }
    if (type === AUTOMATION_STEP_TYPE) {
        return "automation";
    }
    if (type === AI_STEP_TYPE) {
        return "ai";
    }
    return "unknown";
};
