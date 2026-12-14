import { BaseError } from "@webiny/feature/admin";
import { PermissionsErrorCode } from "~/shared/permissions/errors.js";
import type { WorkflowsNotAuthorizedErrorData } from "~/shared/permissions/errors.js";

/*
 * Workflows permission errors, with the same codes and data as the API's permission errors. An
 * error the API returns arrives as a `DomainError` with one of these codes, recognized with
 * `error.is(code)`.
 */
export class WorkflowsNotAuthorizedError extends BaseError<WorkflowsNotAuthorizedErrorData> {
    override readonly code = PermissionsErrorCode.NotAuthorized;

    public constructor(data: WorkflowsNotAuthorizedErrorData) {
        super({ message: `You are not allowed to ${data.action}.`, data });
    }
}
