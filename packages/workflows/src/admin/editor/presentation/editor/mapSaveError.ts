import { DomainError } from "@webiny/feature/admin";
import { isRecord } from "~/admin/editor/model/isRecord.js";
import type { StoreWorkflowUseCase } from "~/admin/editor/useCases/storeWorkflow/abstractions.js";
import { WorkflowErrorCode } from "~/shared/workflow/errors.js";

export interface ValidationFailure {
    kind: "validation";
    message: string;
    stepId: string | null;
    field: string | null;
    workflowId: string | null;
    ruleId: string | null;
}

export interface ConflictFailure {
    kind: "conflict";
    savedByName: string;
}

export interface NotFoundFailure {
    kind: "notFound";
}

// Any other error the server answered with: only its message is shown.
export interface ServerFailure {
    kind: "server";
    message: string;
}

// The request did not get an answer: a `DomainError` without a code of the API.
export interface TransportFailure {
    kind: "transport";
}

export type SaveFailure =
    | ValidationFailure
    | ConflictFailure
    | NotFoundFailure
    | ServerFailure
    | TransportFailure;

const FALLBACK_SAVED_BY = "Someone";

function readString(source: Record<string, unknown>, key: string): string | null {
    const value = source[key];
    return typeof value === "string" && value !== "" ? value : null;
}

// The API's data is read defensively: it may come from any server version.
function mapValidation(error: StoreWorkflowUseCase.Error): ValidationFailure {
    const data: Record<string, unknown> = isRecord(error.data) ? error.data : {};

    return {
        kind: "validation",
        message: error.message,
        stepId: readString(data, "stepId"),
        field: readString(data, "field"),
        workflowId: readString(data, "workflowId"),
        ruleId: readString(data, "ruleId")
    };
}

function mapConflict(error: StoreWorkflowUseCase.Error): ConflictFailure {
    const data: Record<string, unknown> = isRecord(error.data) ? error.data : {};
    const savedBy = isRecord(data.savedBy) ? data.savedBy : {};
    const name = readString(savedBy, "displayName");

    return { kind: "conflict", savedByName: name ?? FALLBACK_SAVED_BY };
}

/*
 * Maps the error of a failed store to what the presenter does about it (R267, R276). An error the
 * API answered with keeps its code and data; a failure without an answer has the default
 * code (R204).
 */
export const mapSaveError = (error: StoreWorkflowUseCase.Error): SaveFailure => {
    if (error.is(DomainError.DEFAULT_CODE)) {
        return { kind: "transport" };
    }
    if (error.is(WorkflowErrorCode.Validation)) {
        return mapValidation(error);
    }
    if (error.is(WorkflowErrorCode.Conflict)) {
        return mapConflict(error);
    }
    if (error.is(WorkflowErrorCode.NotFound)) {
        return { kind: "notFound" };
    }
    return { kind: "server", message: error.message };
};
