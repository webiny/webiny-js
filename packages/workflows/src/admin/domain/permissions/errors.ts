import { BaseError } from "@webiny/feature/admin";
import { PermissionsErrorCode } from "~/shared/permissions/errors.js";
import type { WorkflowsNotAuthorizedErrorData } from "~/shared/permissions/errors.js";

export class WorkflowsNotAuthorizedError extends BaseError<WorkflowsNotAuthorizedErrorData> {
    override readonly code = PermissionsErrorCode.NotAuthorized;

    public constructor(data: WorkflowsNotAuthorizedErrorData) {
        super({ message: `You are not allowed to ${data.action}.`, data });
    }
}
