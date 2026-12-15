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

// The stored workflow changed after the caller loaded it (D131).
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

    // The error field of a step config problem that a schema found: `config.<path>` with the zod
    // issue path joined by dots (array indexes are path parts), or `config` when the issue has no
    // path.
    static fieldOf(path: readonly PropertyKey[]): string {
        if (path.length === 0) {
            return "config";
        }
        return `config.${path.map(String).join(".")}`;
    }

    // Duck-typed so errors thrown by handlers in other packages are recognised.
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

/*
 * A lookup the workflow editor needs failed: the user directory, the teams, the notification
 * transports or the viewer's permissions. Not the workflow storage, so the client is not told
 * that the workflow could not be read or saved; the raw cause stays on `source` (R146).
 */
export class WorkflowLookupError extends PersistenceError {
    override readonly code = "Workflows/Workflow/Lookup" as const;

    constructor(error: unknown) {
        super("A lookup the workflow editor needs failed.", error);
    }
}

// D81, D115.
export class WorkflowHasActiveReviewsError extends BaseError<WorkflowHasActiveReviewsErrorData> {
    override readonly code = WorkflowErrorCode.HasActiveReviews;

    constructor(data: WorkflowHasActiveReviewsErrorData) {
        super({
            message: `The workflow cannot be deleted while ${data.count} review(s) are in progress.`,
            data
        });
    }
}
