import { describe, it, expect } from "vitest";
import { answeredWithFollowUps } from "~/api/features/AdminAssistant/answeredWithFollowUps.js";

type Steps = Parameters<typeof answeredWithFollowUps>[0]["steps"];

const step = (text: string, toolNames: string[] = []) => ({
    text,
    toolCalls: toolNames.map(toolName => ({ toolName }))
});

const stops = (steps: ReturnType<typeof step>[]) => {
    const options: { steps: Steps } = { steps: steps as unknown as Steps };
    return answeredWithFollowUps(options);
};

describe("answeredWithFollowUps", () => {
    it("stops on the follow-ups call once the turn has an answer", () => {
        const steps = [
            step("", ["listContentModels"]),
            step("We have 3 models.", ["suggestFollowUps"])
        ];

        expect(stops(steps)).toBe(true);
    });

    it("stops when the answer came in an earlier step than the follow-ups", () => {
        const steps = [step("We have 3 models."), step("", ["suggestFollowUps"])];

        expect(stops(steps)).toBe(true);
    });

    /*
     * After a lookup, the model sometimes went straight to the follow-ups. Stopping there ended the
     * turn with no text, and the palette showed "No answer returned".
     */
    it("keeps going when the follow-ups call comes before any answer", () => {
        const steps = [step("", ["listContentModels"]), step("", ["suggestFollowUps"])];

        expect(stops(steps)).toBe(false);
    });

    // A step's text comes before its tool calls, so this text introduced the lookup.
    it("does not count text written before the last lookup as the answer", () => {
        const steps = [step("Let me look.", ["listContentModels"]), step("", ["suggestFollowUps"])];

        expect(stops(steps)).toBe(false);
    });

    it("does not count whitespace as an answer", () => {
        const steps = [step("\n\n", ["suggestFollowUps"])];

        expect(stops(steps)).toBe(false);
    });

    it("keeps going when the last step called other tools", () => {
        const steps = [step("Let me look.", ["listContentModels"])];

        expect(stops(steps)).toBe(false);
    });
});
