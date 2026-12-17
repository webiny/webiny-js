import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { AI_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { AUTOMATION_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";

describe("AI_STEP_TYPE", () => {
    it("is the stored id of the AI step type, next to the built-in ones", () => {
        expect(AI_STEP_TYPE).toBe("ai");
        expect(REVIEW_STEP_TYPE).toBe("review");
        expect(AUTOMATION_STEP_TYPE).toBe("automation");
    });
});
