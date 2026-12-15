import type { BaseError } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { GENERIC_ERROR } from "~/admin/review/presentation/actionDialog/reviewErrorMessages.js";
import { PermissionsErrorCode } from "~/shared/permissions/errors.js";

export class SettingsSaveError {
    /*
     * The dialog alert after a failed save (R325, Q68.2, QBZ-74): any error the server answered with
     * (Validation, Persistence, NotAuthorized) shows its message; a failure without an answer, the
     * standard alert.
     */
    static message(error: BaseError<any>): string {
        if (error.is(DomainError.DEFAULT_CODE)) {
            return GENERIC_ERROR;
        }
        return `Could not save: ${error.message}`;
    }

    // A settings answer the server refused for lack of permission.
    static isNotAuthorized(error: BaseError<any>): boolean {
        return error.is(PermissionsErrorCode.NotAuthorized);
    }
}
