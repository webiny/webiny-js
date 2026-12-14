import type { BaseError } from "@webiny/feature/admin";
import { PermissionsErrorCode } from "~/shared/permissions/errors.js";
import { ReviewErrorCode } from "~/shared/review/errors.js";

export type ReviewActionErrorKind =
    | "conflict"
    | "validation"
    | "notAuthorized"
    | "notFound"
    | "targetSync"
    | "generic";

const CONFLICT_CODES: string[] = [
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
export const classifyReviewActionError = (error: BaseError<any>): ReviewActionErrorKind => {
    if (CONFLICT_CODES.includes(error.code)) {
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
};
