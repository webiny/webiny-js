import type { BaseError } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { NO_ACCESS_MESSAGE } from "../noAccessMessage.js";
import type { ReviewActionErrorKind } from "./classifyReviewActionError.js";
import { GENERIC_ERROR } from "./reviewErrorMessages.js";
import { NOT_FOUND_ERROR } from "./reviewErrorMessages.js";

/*
 * The dialog-level text of a failed review call. A server rejection that is not classified shows
 * the server's own message; a failure with no code of its own (`GatewayError.DEFAULT_CODE`, the
 * server did not answer) or with an empty message gets the "did not respond" text. Pure.
 */
export const getActionErrorMessage = (
    kind: ReviewActionErrorKind,
    error: BaseError<any>,
    transportMessage: string = GENERIC_ERROR
): string => {
    if (kind === "notAuthorized") {
        return NO_ACCESS_MESSAGE;
    }
    if (kind === "notFound") {
        return NOT_FOUND_ERROR;
    }
    if (error.is(GatewayError.DEFAULT_CODE) || error.message === "") {
        return transportMessage;
    }
    return error.message;
};
