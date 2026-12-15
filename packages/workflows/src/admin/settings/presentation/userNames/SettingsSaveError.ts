import type { BaseError } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { GENERIC_ERROR } from "~/admin/review/presentation/actionDialog/reviewErrorMessages.js";
import { PermissionsErrorCode } from "~/shared/permissions/errors.js";

export class SettingsSaveError {
    static message(error: BaseError<any>): string {
        if (error.is(DomainError.DEFAULT_CODE)) {
            return GENERIC_ERROR;
        }
        return `Could not save: ${error.message}`;
    }

    static isNotAuthorized(error: BaseError<any>): boolean {
        return error.is(PermissionsErrorCode.NotAuthorized);
    }
}
