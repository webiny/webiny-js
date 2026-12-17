import { describe, it, expect } from "vitest";
import { stopOnFollowUpsAfterAnswer } from "~/api/features/AdminAssistant/stopOnFollowUpsAfterAnswer.js";

type Steps = Parameters<typeof stopOnFollowUpsAfterAnswer>[0]["steps"];

// A step with only the two fields the stop condition reads.
const step = (text: string, toolNames: string[] = []) => ({
    text,
    toolCalls: toolNames.map(toolName => ({ toolName }))
});

const stops = (steps: ReturnType<typeof step>[]) => {
    const asSteps = steps as unknown as Steps;
    return stopOnFollowUpsAfterAnswer({ steps: asSteps });
};

describe("stopOnFollowUpsAfterAnswer", () => {
    it("stops on the follow-ups call once the answer is written", () => {
        const steps = [
            step("", ["queryEntries"]),
            step("Monitors: 4, Keyboards: 4.", ["suggestFollowUps"])
        ];
        const stopped = stops(steps);

        expect(stopped).toBe(true);
    });

    it("stops when the answer came in an earlier step than the follow-ups", () => {
        const steps = [
            step("", ["queryEntries"]),
            step("Monitors: 4."),
            step("", ["suggestFollowUps"])
        ];
        const stopped = stops(steps);

        expect(stopped).toBe(true);
    });

    /*
     * Seen on the server: the model went from its last lookup straight to the follow-ups, with no
     * text in any step. Stopping there left the palette with "No answer returned."
     */
    it("keeps the loop going when the follow-ups come before any answer", () => {
        const steps = [
            step("", ["listContentModels"]),
            step("", ["queryEntries"]),
            step("", ["suggestFollowUps"])
        ];
        const stopped = stops(steps);

        expect(stopped).toBe(false);
    });

    // A line written next to a lookup is a lead-in, not the answer to what the lookup found.
    it("does not count text written before the last lookup as the answer", () => {
        const steps = [
            step("Let me check your products.", ["queryEntries"]),
            step("", ["suggestFollowUps"])
        ];
        const stopped = stops(steps);

        expect(stopped).toBe(false);
    });

    /*
     * A run resumed after a browser tool or an approval starts with that tool's results, so its
     * first step is already after them. Text from before the pause is in an earlier request.
     */
    it("stops on a resumed run once it has written text after the results", () => {
        const steps = [step("Added the hero section.", ["suggestFollowUps"])];
        const stopped = stops(steps);

        expect(stopped).toBe(true);
    });

    it("does not count whitespace as an answer", () => {
        const steps = [step("\n  ", ["suggestFollowUps"])];
        const stopped = stops(steps);

        expect(stopped).toBe(false);
    });

    it("does not stop on a step without the follow-ups call", () => {
        const steps = [step("Monitors: 4.", ["queryEntries"])];
        const stopped = stops(steps);

        expect(stopped).toBe(false);
    });

    it("does not stop before any step has run", () => {
        const stopped = stops([]);

        expect(stopped).toBe(false);
    });
});
