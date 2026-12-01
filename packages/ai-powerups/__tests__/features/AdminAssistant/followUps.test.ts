import { describe, it, expect } from "vitest";
import { stopOnFollowUpsAfterAnswer } from "~/api/features/AdminAssistant/followUps.js";

type Steps = Parameters<typeof stopOnFollowUpsAfterAnswer>[0]["steps"];

/** A step with only the two fields the stop condition reads. */
const step = (text: string, toolNames: string[] = []) => ({
    text,
    toolCalls: toolNames.map(toolName => ({ toolName }))
});

const stops = (steps: ReturnType<typeof step>[]) => {
    return stopOnFollowUpsAfterAnswer({ steps: steps as unknown as Steps });
};

describe("stopOnFollowUpsAfterAnswer", () => {
    it("stops on the follow-ups call once the answer is written", () => {
        expect(
            stops([
                step("", ["queryEntries"]),
                step("Monitors: 4, Keyboards: 4.", ["suggestFollowUps"])
            ])
        ).toBe(true);
    });

    it("stops when the answer came in an earlier step than the follow-ups", () => {
        expect(
            stops([
                step("", ["queryEntries"]),
                step("Monitors: 4."),
                step("", ["suggestFollowUps"])
            ])
        ).toBe(true);
    });

    /*
     * Seen on the server: the model went from its last lookup straight to the follow-ups, with no
     * text in any step. Stopping there left the palette with "No answer returned."
     */
    it("keeps the loop going when the follow-ups come before any answer", () => {
        expect(
            stops([
                step("", ["listContentModels"]),
                step("", ["queryEntries"]),
                step("", ["suggestFollowUps"])
            ])
        ).toBe(false);
    });

    it("does not count whitespace as an answer", () => {
        expect(stops([step("\n  ", ["suggestFollowUps"])])).toBe(false);
    });

    it("does not stop on a step without the follow-ups call", () => {
        expect(stops([step("Monitors: 4.", ["queryEntries"])])).toBe(false);
    });

    it("does not stop before any step has run", () => {
        expect(stops([])).toBe(false);
    });
});
