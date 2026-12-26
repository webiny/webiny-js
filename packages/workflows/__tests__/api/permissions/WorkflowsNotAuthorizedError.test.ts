import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { WorkflowsNotAuthorizedError } from "~/api/domain/permissions/errors.js";

describe("WorkflowsNotAuthorizedError", () => {
    it("carries the refused action", () => {
        const error = new WorkflowsNotAuthorizedError({ action: "cancel" });

        expect(error.code).toBe("Workflows/Workflow/NotAuthorized");
        expect(error.data).toEqual({ action: "cancel" });
        expect(error.message).toContain("cancel");
    });
});
