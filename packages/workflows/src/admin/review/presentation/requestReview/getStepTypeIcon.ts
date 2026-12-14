import { AI_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { AUTOMATION_STEP_TYPE } from "~/shared/workflow/stepTypes.js";

export type StepTypeIconName = "group" | "auto_awesome" | "bolt";

// One map for the type tag icon of a step (design README 3); a "review" step is a People step.
const ICON_BY_TYPE: Record<string, StepTypeIconName> = {
    [AI_STEP_TYPE]: "auto_awesome",
    [AUTOMATION_STEP_TYPE]: "bolt"
};

export const getStepTypeIcon = (type: string): StepTypeIconName => {
    return ICON_BY_TYPE[type] ?? "group";
};
