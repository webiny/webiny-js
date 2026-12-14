import { AI_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import type { EditorStepType } from "~/admin/editor/domain/types.js";

/*
 * The AI editor exists only when the `ai` row is available and has a config schema (R275): then
 * `listAiModels` exists too (`research2-api.md` C).
 */
export const isAiEditable = (stepTypes: EditorStepType[]): boolean => {
    const row = stepTypes.find(item => item.type === AI_STEP_TYPE);
    return row !== undefined && row.available && row.configSchema !== null;
};
