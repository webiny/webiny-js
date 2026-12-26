import { BaseError } from "@webiny/feature/api";
import { PermissionsErrorCode } from "~/shared/permissions/errors.js";
import type { WorkflowsNotAuthorizedErrorData } from "~/shared/permissions/errors.js";

export class WorkflowsNotAuthenticatedError extends BaseError {
    override readonly code = "Security/Identity/NotAuthenticated" as const;

    constructor() {
        super({ message: "You must be signed in to use workflows." });
    }
}

export class WorkflowsNotAuthorizedError extends BaseError<WorkflowsNotAuthorizedErrorData> {
    override readonly code = PermissionsErrorCode.NotAuthorized;

    constructor(data: WorkflowsNotAuthorizedErrorData) {
        super({ message: `You are not allowed to ${data.action}.`, data });
    }
}
