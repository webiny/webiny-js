import { PEOPLE_TAB } from "~/admin/editor/presentation/stepForm/peopleTabs.js";
import type { StepErrorTab } from "~/admin/editor/model/EditorStepDraft.js";

export type { StepErrorTab };

export const STEP_DRAWER_TAB = PEOPLE_TAB;

export const STEP_ERROR_TAB_LABELS: Record<StepErrorTab, string> = {
    general: "General",
    assignment: "Assignment"
};
