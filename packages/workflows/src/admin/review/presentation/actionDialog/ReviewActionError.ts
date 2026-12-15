import type { BaseError } from "@webiny/feature/admin";
import { PermissionsErrorCode } from "~/shared/permissions/errors.js";
import { ReviewErrorCode } from "~/shared/review/errors.js";
import { DomainError } from "@webiny/feature/admin";
import { NO_ACCESS_MESSAGE } from "../noAccessMessage.js";
import { GENERIC_ERROR } from "./reviewErrorMessages.js";
import { NOT_FOUND_ERROR } from "./reviewErrorMessages.js";

export type ReviewActionErrorKind =
    | "conflict"
    | "validation"
    | "notAuthorized"
    | "notFound"
    | "targetSync"
    | "generic";

export class ReviewActionError {
    private static readonly CONFLICT_CODES: string[] = [
        ReviewErrorCode.StepNotCurrent,
        ReviewErrorCode.InvalidState,
        ReviewErrorCode.NotOwner,
        ReviewErrorCode.AlreadyOwner,
        ReviewErrorCode.StepNotTakeable,
        ReviewErrorCode.StepNotReassignable,
        ReviewErrorCode.ReassignTargetInvalid,
        ReviewErrorCode.AlreadyActive
    ];

    /*
     * R220: how a failed review action maps to dialog behaviour, by the code of the failed `Result`'s
     * error. A failure with no code of its own (`DomainError.DEFAULT_CODE`) is "generic". Pure.
     */
    static classify(error: BaseError<any>): ReviewActionErrorKind {
        if (ReviewActionError.CONFLICT_CODES.includes(error.code)) {
            return "conflict";
        }
        if (error.is(ReviewErrorCode.Validation)) {
            return "validation";
        }
        if (error.is(PermissionsErrorCode.NotAuthorized)) {
            return "notAuthorized";
        }
        if (error.is(ReviewErrorCode.NotFound)) {
            return "notFound";
        }
        // R266: the review was saved, only the content sync failed.
        if (error.is(ReviewErrorCode.TargetSync)) {
            return "targetSync";
        }
        return "generic";
    }

    /*
     * The dialog-level text of a failed review call. A server rejection that is not classified shows
     * the server's own message; a failure with no code of its own (`DomainError.DEFAULT_CODE`, the
     * server did not answer) or with an empty message gets the "did not respond" text. Pure.
     */
    static message(
        kind: ReviewActionErrorKind,
        error: BaseError<any>,
        transportMessage: string = GENERIC_ERROR
    ): string {
        if (kind === "notAuthorized") {
            return NO_ACCESS_MESSAGE;
        }
        if (kind === "notFound") {
            return NOT_FOUND_ERROR;
        }
        if (error.is(DomainError.DEFAULT_CODE) || error.message === "") {
            return transportMessage;
        }
        return error.message;
    }
}
