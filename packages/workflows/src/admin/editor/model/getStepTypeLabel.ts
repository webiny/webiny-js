import { AI_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { AUTOMATION_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import type { EditorStepType } from "~/admin/editor/domain/types.js";

const UI_NAMES: Record<string, string> = {
    [REVIEW_STEP_TYPE]: "People",
    [AUTOMATION_STEP_TYPE]: "Automation",
    [AI_STEP_TYPE]: "AI"
};

// The UI names of the known types (D98); an unknown type shows the server's title, else its id.
export const getStepTypeLabel = (type: string, stepTypes: EditorStepType[]): string => {
    const known = UI_NAMES[type];
    if (known !== undefined) {
        return known;
    }
    const listed = stepTypes.find(item => item.type === type);
    return listed ? listed.title : type;
};
