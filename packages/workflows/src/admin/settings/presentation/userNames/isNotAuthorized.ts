import type { BaseError } from "@webiny/feature/admin";
import { PermissionsErrorCode } from "~/shared/permissions/errors.js";

// A settings answer the server refused for lack of permission.
export const isNotAuthorized = (error: BaseError<any>): boolean => {
    return error.is(PermissionsErrorCode.NotAuthorized);
};
