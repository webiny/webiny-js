import type { PrepareStepFunction } from "ai";
import type { ToolSet } from "ai";

/*
 * Takes the tools away on the last step the loop allows, so that step writes the answer.
 *
 * `stepCountIs` ends the turn after the last step. When the model spent that step on a tool call,
 * a lookup or `suggestFollowUps`, the turn ended before any answer was written, and the palette
 * showed "No answer returned". With `toolChoice: "none"` the model can only write text there, so it
 * answers with what it has found so far.
 */
export const answerOnLastStep = (maxSteps: number): PrepareStepFunction<ToolSet> => {
    return ({ stepNumber }) => {
        if (stepNumber < maxSteps - 1) {
            return undefined;
        }
        return { toolChoice: "none" };
    };
};
