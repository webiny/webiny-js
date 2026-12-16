import { BaseError } from "@webiny/feature/admin";
import { WorkflowErrorCode } from "~/shared/workflow/errors.js";
import type { WorkflowConflictErrorData } from "~/shared/workflow/errors.js";
import type { WorkflowHasActiveReviewsErrorData } from "~/shared/workflow/errors.js";
import type { WorkflowNotFoundErrorData } from "~/shared/workflow/errors.js";
import type { WorkflowValidationErrorData } from "~/shared/workflow/errors.js";

export class WorkflowNotFoundError extends BaseError<WorkflowNotFoundErrorData> {
    override readonly code = WorkflowErrorCode.NotFound;

    public constructor(data: WorkflowNotFoundErrorData) {
        super({ message: `Workflow "${data.id}" was not found.`, data });
    }
}

export class WorkflowConflictError extends BaseError<WorkflowConflictErrorData> {
    override readonly code = WorkflowErrorCode.Conflict;

    public constructor(data: WorkflowConflictErrorData) {
        super({
            message: `The workflow was changed by ${data.savedBy.displayName} on ${data.savedOn}. Reload it to see the latest version.`,
            data
        });
    }
}

export class WorkflowValidationError extends BaseError<WorkflowValidationErrorData> {
    override readonly code = WorkflowErrorCode.Validation;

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
    override readonly code = WorkflowErrorCode.Persistence;

    public constructor() {
        super({ message: "The workflow could not be read or saved." });
    }
}

export class WorkflowHasActiveReviewsError extends BaseError<WorkflowHasActiveReviewsErrorData> {
    override readonly code = WorkflowErrorCode.HasActiveReviews;

    public constructor(data: WorkflowHasActiveReviewsErrorData) {
        super({
            message: `The workflow cannot be deleted while ${data.count} review(s) are in progress.`,
            data
        });
    }
}
