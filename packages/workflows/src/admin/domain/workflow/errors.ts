import { BaseError } from "@webiny/feature/admin";
import type { BlockingReview } from "~/admin/review/domain/types.js";

/*
 * Workflow errors, with the same codes and data as api-workflows' workflow errors. An error the API
 * returns arrives as a `DomainError` with one of these codes: the classes describe its type, and
 * `error.is(code)` recognizes it. The admin raises an error itself as an instance of its class.
 */

export interface WorkflowNotFoundErrorData {
    id: string;
}

export class WorkflowNotFoundError extends BaseError<WorkflowNotFoundErrorData> {
    override readonly code = "Workflows/Workflow/NotFound" as const;

    public constructor(data: WorkflowNotFoundErrorData) {
        super({ message: `Workflow "${data.id}" was not found.`, data });
    }
}

export interface WorkflowConflictErrorData {
    savedOn: string;
    savedBy: {
        id: string;
        displayName: string;
        type: string;
    };
}

// The stored workflow changed after the editor loaded it (D131).
export class WorkflowConflictError extends BaseError<WorkflowConflictErrorData> {
    override readonly code = "Workflows/Workflow/Conflict" as const;

    public constructor(data: WorkflowConflictErrorData) {
        super({
            message: `The workflow was changed by ${data.savedBy.displayName} on ${data.savedOn}. Reload it to see the latest version.`,
            data
        });
    }
}

/*
 * Where a validation problem is (R267, R288). `stepId` is null for a problem of the whole
 * workflow; `field` is null when no field can be named; `workflowId` is the other workflow of the
 * duplicate-model error; `ruleId` is the routing rule of a rule-level failure, null otherwise.
 */
export interface WorkflowValidationErrorData {
    stepId: string | null;
    field: string | null;
    workflowId: string | null;
    ruleId: string | null;
}

export class WorkflowValidationError extends BaseError<WorkflowValidationErrorData> {
    override readonly code = "Workflows/Workflow/Validation" as const;

    public constructor(message: string, where: Partial<WorkflowValidationErrorData> = {}) {
        super({
            message,
            data: {
                stepId: where.stepId ?? null,
                field: where.field ?? null,
                workflowId: where.workflowId ?? null,
                ruleId: where.ruleId ?? null
            }
        });
    }
}

export class WorkflowPersistenceError extends BaseError {
    override readonly code = "Workflows/Workflow/Persistence" as const;

    public constructor() {
        super({ message: "The workflow could not be read or saved." });
    }
}

export interface WorkflowHasActiveReviewsErrorData {
    // The exact number of reviews in progress (D115).
    count: number;
    // Up to five reviews the viewer can read (R57).
    reviews: BlockingReview[];
}

// A workflow cannot be deleted while reviews are in progress (D81, D115).
export class WorkflowHasActiveReviewsError extends BaseError<WorkflowHasActiveReviewsErrorData> {
    override readonly code = "Workflows/Workflow/HasActiveReviews" as const;

    public constructor(data: WorkflowHasActiveReviewsErrorData) {
        super({
            message: `The workflow cannot be deleted while ${data.count} review(s) are in progress.`,
            data
        });
    }
}
