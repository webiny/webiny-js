import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import type { EditorStepType } from "~/admin/editor/domain/types.js";

/*
 * False only when `listStepTypes` lists the `review` row as not available (teams are off, R290).
 * A missing row means the list did not load, which must not lock the People steps.
 */
export const isReviewAvailable = (stepTypes: EditorStepType[]): boolean => {
    const row = stepTypes.find(item => item.type === REVIEW_STEP_TYPE);
    return row === undefined || row.available;
};
