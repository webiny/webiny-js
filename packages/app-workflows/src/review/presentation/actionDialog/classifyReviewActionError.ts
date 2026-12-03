import { ReviewErrorCode } from "~/review/domain/ReviewErrorCode.js";
import { readReviewError } from "./readReviewError.js";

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

// R220: how a failed review action maps to dialog behaviour, by error code. Pure.
export const classifyReviewActionError = (error: unknown): ReviewActionErrorKind => {
    const reviewError = readReviewError(error);
    if (!reviewError) {
        return "generic";
    }
    if (CONFLICT_CODES.includes(reviewError.code)) {
        return "conflict";
    }
    if (reviewError.is(ReviewErrorCode.Validation)) {
        return "validation";
    }
    if (reviewError.is(ReviewErrorCode.NotAuthorized)) {
        return "notAuthorized";
    }
    if (reviewError.is(ReviewErrorCode.NotFound)) {
        return "notFound";
    }
    // R266: the review was saved, only the content sync failed.
    if (reviewError.is(ReviewErrorCode.TargetSync)) {
        return "targetSync";
    }
    return "generic";
};
