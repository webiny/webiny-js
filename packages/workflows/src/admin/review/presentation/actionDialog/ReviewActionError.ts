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
        if (error.is(ReviewErrorCode.TargetSync)) {
            return "targetSync";
        }
        return "generic";
    }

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
