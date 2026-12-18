import type { PrepareStepFunction } from "ai";
import type { ToolSet } from "ai";

/*
 * `stepCountIs` ends the turn after the last step, so a lookup there leaves no answer. Tools that end
 * the turn themselves, an approval or a screen action, still show the user something.
 */
export const answerOnLastStep = (
    maxSteps: number,
    turnEndingTools: string[]
): PrepareStepFunction<ToolSet> => {
    return ({ stepNumber }) => {
        if (stepNumber < maxSteps - 1) {
            return undefined;
        }
        if (turnEndingTools.length === 0) {
            return { toolChoice: "none" };
        }
        return { activeTools: turnEndingTools };
    };
};
