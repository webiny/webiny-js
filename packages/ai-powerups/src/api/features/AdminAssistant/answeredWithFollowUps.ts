import type { StopCondition } from "ai";
import type { ToolSet } from "ai";
import { FOLLOW_UPS_TOOL } from "./followUps.js";

/*
 * Stops the loop on the follow-ups call, but only once the turn has an answer.
 *
 * The model sometimes skips the answer and goes straight to the follow-ups after a lookup. Stopping
 * there left the turn with no text, and the palette showed "No answer returned". Without an answer
 * the loop runs one more step, in which the model writes it.
 *
 * Only text after the last lookup counts. A step's text comes before its tool calls, so "Let me look."
 * in the step that calls `listContentModels` is a preamble, not the answer.
 */
export const answeredWithFollowUps: StopCondition<ToolSet> = ({ steps }) => {
    const last = steps[steps.length - 1];
    if (!last?.toolCalls.some(call => call.toolName === FOLLOW_UPS_TOOL)) {
        return false;
    }

    const doesWork = (step: (typeof steps)[number]) => {
        return step.toolCalls.some(call => call.toolName !== FOLLOW_UPS_TOOL);
    };
    const lastWork = steps.findLastIndex(doesWork);
    const afterLastWork = steps.slice(lastWork + 1);

    return afterLastWork.some(step => step.text.trim().length > 0);
};
