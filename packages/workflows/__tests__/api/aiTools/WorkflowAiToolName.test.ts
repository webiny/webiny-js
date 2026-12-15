import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { WorkflowAiToolName } from "~/api/domain/aiTools/WorkflowAiToolName.js";

describe("WorkflowAiToolName.isValid", () => {
    it.each(["a", "readTarget", "updateTargetFields", "my_tool_2", "A", `a${"b".repeat(63)}`])(
        "accepts %s",
        name => {
            expect(WorkflowAiToolName.isValid(name)).toBe(true);
        }
    );

    it.each([
        ["empty", ""],
        ["starts with a digit", "1tool"],
        ["starts with an underscore", "_tool"],
        ["contains a hyphen", "my-tool"],
        ["contains a space", "my tool"],
        ["contains a dot", "cms.tool"],
        ["contains a non-ASCII letter", "tÖol"],
        ["has a trailing newline", "tool\n"],
        ["is 65 characters long", `a${"b".repeat(64)}`]
    ])("rejects a name that %s", (_label, name) => {
        expect(WorkflowAiToolName.isValid(name)).toBe(false);
    });
});
