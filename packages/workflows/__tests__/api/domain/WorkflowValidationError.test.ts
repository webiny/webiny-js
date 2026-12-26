import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { WorkflowValidationError } from "~/api/domain/workflow/errors.js";

describe("WorkflowValidationError.fieldOf", () => {
    it("joins the zod issue path under config", () => {
        expect(WorkflowValidationError.fieldOf(["teams"])).toBe("config.teams");
        expect(WorkflowValidationError.fieldOf(["assignment", "strategy"])).toBe(
            "config.assignment.strategy"
        );
    });

    it("writes array indexes as path parts", () => {
        expect(WorkflowValidationError.fieldOf(["teams", 0])).toBe("config.teams.0");
        expect(WorkflowValidationError.fieldOf(["assignment", "rules", 2, "target", "id"])).toBe(
            "config.assignment.rules.2.target.id"
        );
    });

    it("is just config for an issue with no path", () => {
        expect(WorkflowValidationError.fieldOf([])).toBe("config");
    });
});
