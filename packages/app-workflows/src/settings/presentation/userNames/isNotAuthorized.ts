import { GraphQLOperationError } from "@webiny/app/errors/index.js";
import { SettingsErrorCode } from "~/settings/domain/SettingsErrorCode.js";

// A settings answer the server refused for lack of permission.
export const isNotAuthorized = (error: unknown): boolean => {
    if (!(error instanceof GraphQLOperationError)) {
        return false;
    }
    return error.code === SettingsErrorCode.NotAuthorized;
};
