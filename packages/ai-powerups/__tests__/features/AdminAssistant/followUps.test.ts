import { describe, it, expect } from "vitest";
import { answeredWithFollowUps } from "~/api/features/AdminAssistant/followUps.js";

type Steps = Parameters<typeof answeredWithFollowUps>[0]["steps"];

const step = (text: string, toolNames: string[] = []) => ({
    text,
    toolCalls: toolNames.map(toolName => ({ toolName }))
});

const stops = (...steps: ReturnType<typeof step>[]) => {
    return answeredWithFollowUps({ steps: steps as unknown as Steps });
};

describe("answeredWithFollowUps", () => {
    it("stops on the follow-ups call once the turn has an answer", () => {
        expect(
            stops(step("", ["listContentModels"]), step("We have 3 models.", ["suggestFollowUps"]))
        ).toBe(true);
    });

    it("stops when the answer came in an earlier step than the follow-ups", () => {
        expect(stops(step("We have 3 models."), step("", ["suggestFollowUps"]))).toBe(true);
    });

    /*
     * After a lookup, the model sometimes went straight to the follow-ups. Stopping there ended the
     * turn with no text, and the palette showed "No answer returned".
     */
    it("keeps going when the follow-ups call comes before any answer", () => {
        expect(stops(step("", ["listContentModels"]), step("", ["suggestFollowUps"]))).toBe(false);
    });

    it("does not count whitespace as an answer", () => {
        expect(stops(step("\n\n", ["suggestFollowUps"]))).toBe(false);
    });

    it("keeps going when the last step called other tools", () => {
        expect(stops(step("Let me look.", ["listContentModels"]))).toBe(false);
    });
});
