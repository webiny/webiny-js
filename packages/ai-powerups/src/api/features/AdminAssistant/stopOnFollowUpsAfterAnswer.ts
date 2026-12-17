import type { StopCondition } from "ai";
import type { ToolSet } from "ai";
import { FOLLOW_UPS_TOOL } from "./followUps.js";

/**
 * Stops the agent loop on the follow-ups call, but only once the answer is written.
 *
 * The prompt asks for the answer first and the follow-ups last, and stopping on the call saves the
 * step the SDK would spend letting the model react to its own suggestions. Some models skip the
 * answer and go straight from their last lookup to the follow-ups. Stopping there ended the run with
 * no text, and the palette showed "No answer returned."
 *
 * The answer is text written after the last tool results, so the steps are read back to the last
 * one that called any other tool. Text in that step is a lead-in ("Let me check your products."),
 * not the answer. A resumed run starts with the results it waited for, so text from before the pause
 * never counts. Without an answer, the loop goes on, and the tool result asks for it.
 */
export const stopOnFollowUpsAfterAnswer: StopCondition<ToolSet> = ({ steps }) => {
    const last = steps[steps.length - 1];
    if (!last || !last.toolCalls.some(call => call.toolName === FOLLOW_UPS_TOOL)) {
        return false;
    }

    for (let index = steps.length - 1; index >= 0; index--) {
        const step = steps[index];
        const calledOtherTool = step.toolCalls.some(call => call.toolName !== FOLLOW_UPS_TOOL);
        if (calledOtherTool) {
            return false;
        }
        if (step.text.trim().length > 0) {
            return true;
        }
    }

    return false;
};
