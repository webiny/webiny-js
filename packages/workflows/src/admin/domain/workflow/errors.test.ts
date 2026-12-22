// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { StoreWorkflowUseCase } from "~/admin/editor/useCases/storeWorkflow/abstractions.js";
import { WorkflowConflictError } from "./errors.js";
import { WorkflowHasActiveReviewsError } from "./errors.js";
import { WorkflowNotFoundError } from "./errors.js";
import { WorkflowPersistenceError } from "./errors.js";
import { WorkflowValidationError } from "./errors.js";

describe("workflow errors", () => {
    it("use the codes of api-workflows' workflow errors", () => {
        expect(new WorkflowNotFoundError({ id: "w-1" }).code).toBe("Workflows/Workflow/NotFound");
        expect(
            new WorkflowConflictError({
                savedOn: "2026-10-18T10:00:00.000Z",
                savedBy: { id: "u-1", displayName: "Grace", type: "admin" }
            }).code
        ).toBe("Workflows/Workflow/Conflict");
        expect(new WorkflowValidationError("Invalid.").code).toBe(
            "Workflows/Workflow/ValidationError"
        );
        expect(new WorkflowPersistenceError().code).toBe("Workflows/Workflow/PersistenceError");
        expect(new WorkflowHasActiveReviewsError({ count: 0, reviews: [] }).code).toBe(
            "Workflows/Workflow/HasActiveReviews"
        );
    });

    it("recognizes a validation error the API sent by its code and reads its data", () => {
        const error = new DomainError({
            code: "Workflows/Workflow/ValidationError",
            message: "The target user is not a member of the step's teams.",
            data: {
                stepId: "step-1",
                field: "config.assignment.rules.target",
                workflowId: null,
                ruleId: "r-1"
            }
        }) as StoreWorkflowUseCase.Error;

        expect(error.is("Workflows/Workflow/ValidationError")).toBe(true);
        if (error.is("Workflows/Workflow/ValidationError")) {
            expect(error.data.ruleId).toBe("r-1");
            expect(error.data.stepId).toBe("step-1");
        }
        expect(error.is("Workflows/Workflow/Conflict")).toBe(false);
    });
});
