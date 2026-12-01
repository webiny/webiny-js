import { tool } from "ai";
import type { StopCondition, ToolSet } from "ai";
import { z } from "zod";

export const FOLLOW_UPS_TOOL = "suggestFollowUps";

/** More than this and the chips wrap onto a second row in the palette. */
const MAX_FOLLOW_UPS = 3;

/*
 * No `.max()` here. The SDK validates the input against this schema, and a model that sends four
 * questions would have the whole call rejected. `readFollowUps` keeps the first three instead.
 */
const inputSchema = z.object({
    questions: z
        .array(z.string())
        .describe(
            `Up to ${MAX_FOLLOW_UPS} short questions the user is likely to ask next, in their own voice.`
        )
});

/**
 * How the model hands the palette its follow-up suggestions.
 *
 * A tool rather than a convention in the answer text: the text streams to the screen as it arrives,
 * so a trailing marker would flash up before anything could strip it. The input arrives as one typed
 * value instead.
 *
 * Defined here, not registered as an `AiSdkToolDefinition`. Those are offered to every AI caller,
 * and suggesting a next question only means something in the palette.
 *
 * Once the answer is written, the loop stops as soon as this is called (see
 * `stopOnFollowUpsAfterAnswer`), so it costs no extra model step.
 */
export const followUpsTool = tool({
    description:
        "Call once, last, after you have written your answer as text, with up to three follow-up questions. Do not call it when your answer is an error, or when you have proposed a change that waits for approval.",
    inputSchema,
    /*
     * The model reads this only when it called the tool before writing any answer, since the loop
     * stops on the call otherwise (see `stopOnFollowUpsAfterAnswer`). So it asks for the answer.
     */
    execute: async () =>
        "Shown to the user. You have not written an answer yet: write it now as text, for the question the user asked."
});

/**
 * Stops the agent loop on the follow-ups call, but only once the run has written some answer text.
 *
 * The prompt asks for the answer first and the follow-ups last, and stopping on the call saves the
 * step the SDK would spend letting the model react to its own suggestions. Some models skip the
 * answer and go straight from their last lookup to the follow-ups. Stopping there ended the run with
 * no text, and the palette showed "No answer returned." Without any text yet, the loop goes on, and
 * the tool result asks for the answer.
 */
export const stopOnFollowUpsAfterAnswer: StopCondition<ToolSet> = ({ steps }) => {
    const last = steps[steps.length - 1];
    if (!last || !last.toolCalls.some(call => call.toolName === FOLLOW_UPS_TOOL)) {
        return false;
    }

    return steps.some(step => step.text.trim().length > 0);
};

/** The questions from a call's input, or none when the model sent something else. */
export const readFollowUps = (input: unknown): string[] => {
    const parsed = inputSchema.safeParse(input);

    if (!parsed.success) {
        return [];
    }

    return parsed.data.questions
        .map(question => question.trim())
        .filter(Boolean)
        .slice(0, MAX_FOLLOW_UPS);
};
