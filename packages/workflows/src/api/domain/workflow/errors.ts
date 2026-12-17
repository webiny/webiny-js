import { BaseError } from "@webiny/feature/api";
import { PersistenceError } from "~/api/domain/PersistenceError.js";
import { WorkflowErrorCode } from "~/shared/workflow/errors.js";
import type { WorkflowConflictErrorData } from "~/shared/workflow/errors.js";
import type { WorkflowHasActiveReviewsErrorData } from "~/shared/workflow/errors.js";
import type { WorkflowNotFoundErrorData } from "~/shared/workflow/errors.js";
import type { WorkflowValidationErrorData } from "~/shared/workflow/errors.js";

export class WorkflowNotFoundError extends BaseError<WorkflowNotFoundErrorData> {
    override readonly code = WorkflowErrorCode.NotFound;

    constructor(data: WorkflowNotFoundErrorData) {
        super({
            message: `Workflow "${data.id}" was not found.`,
            data
        });
    }
}

export class WorkflowConflictError extends BaseError<WorkflowConflictErrorData> {
    override readonly code = WorkflowErrorCode.Conflict;

    constructor(data: WorkflowConflictErrorData) {
        super({
            message: `The workflow was changed by ${data.savedBy.displayName} on ${data.savedOn}. Reload it to see the latest version.`,
            data
        });
    }
}

export class WorkflowValidationError extends BaseError<WorkflowValidationErrorData> {
    override readonly code = WorkflowErrorCode.Validation;

    constructor(message: string, where: Partial<WorkflowValidationErrorData> = {}) {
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

    static fieldOf(path: readonly PropertyKey[]): string {
        if (path.length === 0) {
            return "config";
        }
        return `config.${path.map(String).join(".")}`;
    }

    static is(error: unknown): error is WorkflowValidationError {
        return (
            error instanceof Error &&
            (error as Partial<WorkflowValidationError>).code === WorkflowErrorCode.Validation
        );
    }
}

export class WorkflowPersistenceError extends PersistenceError {
    override readonly code = WorkflowErrorCode.Persistence;

    constructor(error: unknown) {
        super("The workflow could not be read or saved.", error);
    }
}

export class WorkflowLookupError extends PersistenceError {
    override readonly code = "Workflows/Workflow/Lookup" as const;

    constructor(error: unknown) {
        super("A lookup the workflow editor needs failed.", error);
    }
}

export class WorkflowHasActiveReviewsError extends BaseError<WorkflowHasActiveReviewsErrorData> {
    override readonly code = WorkflowErrorCode.HasActiveReviews;

    constructor(data: WorkflowHasActiveReviewsErrorData) {
        super({
            message: `The workflow cannot be deleted while ${data.count} review(s) are in progress.`,
            data
        });
    }
}
