import type { BaseError } from "@webiny/feature/admin";

// A settings answer the server refused for lack of permission.
export const isNotAuthorized = (error: BaseError<any>): boolean => {
    return error.is("Workflows/Workflow/NotAuthorized");
};
