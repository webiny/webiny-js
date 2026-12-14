// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { DomainErrorData } from "@webiny/feature/admin";
import { mapSaveError } from "./mapSaveError.js";

const operationError = (
    code: string,
    data: DomainErrorData | null = null,
    message = "Failed."
): DomainError => {
    return new DomainError({ message, code, data });
};

describe("mapSaveError (R267, R276)", () => {
    it("reads the validation data", () => {
        const error = operationError(
            "Workflows/Workflow/Validation",
            { stepId: "step-1", field: "config.teams", workflowId: null },
            "Step needs a team."
        );

        expect(mapSaveError(error)).toEqual({
            kind: "validation",
            message: "Step needs a team.",
            stepId: "step-1",
            field: "config.teams",
            workflowId: null,
            ruleId: null
        });
    });

    it("reads the other workflow's id of a duplicate-model error", () => {
        const error = operationError("Workflows/Workflow/Validation", {
            stepId: null,
            field: "models",
            workflowId: "workflow-9"
        });

        expect(mapSaveError(error)).toMatchObject({
            kind: "validation",
            stepId: null,
            field: "models",
            workflowId: "workflow-9"
        });
    });

    it("treats missing or malformed validation data as nulls", () => {
        expect(mapSaveError(operationError("Workflows/Workflow/Validation"))).toMatchObject({
            kind: "validation",
            stepId: null,
            field: null,
            workflowId: null
        });
        const malformed = operationError("Workflows/Workflow/Validation", {
            stepId: 5,
            field: {},
            workflowId: ""
        });
        expect(mapSaveError(malformed)).toMatchObject({
            stepId: null,
            field: null,
            workflowId: null
        });
    });

    it("names who saved the newer version of a conflict, else Someone (Q43)", () => {
        const named = operationError("Workflows/Workflow/Conflict", {
            savedOn: "2026-10-18T10:00:00.000Z",
            savedBy: { id: "user-2", displayName: "Grace Hopper" }
        });
        const anonymous = operationError("Workflows/Workflow/Conflict", { savedOn: "x" });
        const empty = operationError("Workflows/Workflow/Conflict", {
            savedBy: { displayName: "" }
        });

        expect(mapSaveError(named)).toEqual({ kind: "conflict", savedByName: "Grace Hopper" });
        expect(mapSaveError(anonymous)).toEqual({ kind: "conflict", savedByName: "Someone" });
        expect(mapSaveError(empty)).toEqual({ kind: "conflict", savedByName: "Someone" });
    });

    it("maps NotFound", () => {
        expect(mapSaveError(operationError("Workflows/Workflow/NotFound", { id: "w" }))).toEqual({
            kind: "notFound"
        });
    });

    it("maps every other server error to its message", () => {
        const persistence = operationError("Workflows/Workflow/Persistence", null, "Disk full.");
        const unknown = operationError("Something/Else", null, "Odd.");

        expect(mapSaveError(persistence)).toEqual({ kind: "server", message: "Disk full." });
        expect(mapSaveError(unknown)).toEqual({ kind: "server", message: "Odd." });
    });

    it("maps a failure without a code of the API to a transport failure", () => {
        expect(mapSaveError(new DomainError({ message: "Failed to fetch" }))).toEqual({
            kind: "transport"
        });
        expect(mapSaveError(DomainError.from("boom"))).toEqual({ kind: "transport" });
    });

    it("reads the rule id of a validation error, null when the server sends none (R288)", () => {
        const withRule = mapSaveError(
            operationError(
                "Workflows/Workflow/Validation",
                {
                    stepId: "step-1",
                    field: "config.assignment.rules.target",
                    workflowId: null,
                    ruleId: "r-1"
                },
                "The target team is not one of the step's reviewing teams."
            )
        );
        const withoutRule = mapSaveError(
            operationError(
                "Workflows/Workflow/Validation",
                { stepId: "step-1", field: "title", workflowId: null },
                "Step needs a title."
            )
        );

        expect(withRule).toMatchObject({ kind: "validation", ruleId: "r-1" });
        expect(withoutRule).toMatchObject({ kind: "validation", ruleId: null });
    });
});
