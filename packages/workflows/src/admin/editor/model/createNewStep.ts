import { DEFAULT_STEP_COLOUR } from "~/admin/editor/domain/stepColours.js";
import { AI_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { AUTOMATION_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import type { NotificationTransport } from "~/admin/editor/domain/types.js";
import { createDefaultAssignment } from "./createDefaultAssignment.js";

const EMAIL_TRANSPORT_ID = "e-mail";

export interface NewStepParams {
    id: string;
    type: string;
    transports: NotificationTransport[];
}

const createConfig = (type: string): unknown => {
    if (type === REVIEW_STEP_TYPE) {
        return { teams: [], assignment: createDefaultAssignment() };
    }
    if (type === AUTOMATION_STEP_TYPE) {
        return { automationId: "", settings: {} };
    }
    if (type === AI_STEP_TYPE) {
        return { instructions: "", model: "", tools: [] };
    }
    return {};
};

/*
 * A new step (R270, R272, R273): Orange, no title, the config defaults of its type, and for a People
 * step `e-mail` ticked when that transport exists (QBZ-45).
 */
export const createNewStep = (params: NewStepParams): EditorStep => {
    const hasEmail = params.transports.some(transport => transport.id === EMAIL_TRANSPORT_ID);
    const ticked = params.type === REVIEW_STEP_TYPE && hasEmail;

    return {
        id: params.id,
        title: "",
        color: DEFAULT_STEP_COLOUR,
        description: null,
        type: params.type,
        notificationIds: ticked ? [EMAIL_TRANSPORT_ID] : [],
        config: createConfig(params.type)
    };
};
