import type { BaseError } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { GENERIC_ERROR } from "~/admin/review/presentation/actionDialog/reviewErrorMessages.js";

/*
 * The dialog alert after a failed save (R325, Q68.2, QBZ-74): any error the server answered with
 * (Validation, Persistence, NotAuthorized) shows its message; a failure without an answer, the
 * standard alert.
 */
export const getSettingsSaveError = (error: BaseError<any>): string => {
    if (error.is(DomainError.DEFAULT_CODE)) {
        return GENERIC_ERROR;
    }
    return `Could not save: ${error.message}`;
};
