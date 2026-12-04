import { BaseError } from "@webiny/feature/admin";

/*
 * Background task errors, with the same codes and data as the API's background task errors
 * (`~/api/domain/errors.ts`). An error the API returns arrives as a `GatewayError` with one of
 * these codes: the classes describe its type, and `error.is(code)` recognizes it. The admin raises
 * an error itself as an instance of its class.
 */

export class TaskNotFoundError extends BaseError {
    override readonly code = "BackgroundTasks/Task/NotFoundError" as const;

    public constructor() {
        super({
            message: "Task not found."
        });
    }
}

export interface TaskAbortErrorData {
    id: string;
    status: string;
}

export class TaskAbortError extends BaseError<TaskAbortErrorData> {
    override readonly code = "BackgroundTasks/Task/Abort" as const;

    public constructor(data: TaskAbortErrorData) {
        super({
            message: "Cannot abort a task that is not pending or running!",
            data
        });
    }
}

export interface BackgroundTaskValidationIssue {
    field: string;
    code: string;
    message: string;
}

export interface BackgroundTaskValidationErrorData {
    issues: BackgroundTaskValidationIssue[];
}

export class BackgroundTaskValidationError extends BaseError<BackgroundTaskValidationErrorData> {
    override readonly code = "BackgroundTasks/Task/ValidationError" as const;

    public constructor(message: string, data: BackgroundTaskValidationErrorData = { issues: [] }) {
        super({
            message,
            data
        });
    }
}

export class BackgroundTaskNotAuthorizedError extends BaseError {
    override readonly code = "BackgroundTasks/Task/NotAuthorized" as const;

    public constructor() {
        super({
            message: "Not authorized!"
        });
    }
}
