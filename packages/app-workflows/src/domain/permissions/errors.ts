import { BaseError } from "@webiny/feature/admin";

/*
 * Workflows permission errors, with the same codes and data as api-workflows' permission errors.
 * An error the API returns arrives as a `GatewayError` with one of these codes, recognized with
 * `error.is(code)`.
 */

export interface WorkflowsNotAuthorizedErrorData {
    // What was refused, e.g. `cancel`.
    action: string;
}

export class WorkflowsNotAuthorizedError extends BaseError<WorkflowsNotAuthorizedErrorData> {
    override readonly code = "Workflows/Workflow/NotAuthorized" as const;

    public constructor(data: WorkflowsNotAuthorizedErrorData) {
        super({ message: `You are not allowed to ${data.action}.`, data });
    }
}
