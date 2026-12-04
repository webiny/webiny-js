import type { BaseError } from "@webiny/feature/admin";

export type ReviewActionErrorKind =
    | "conflict"
    | "validation"
    | "notAuthorized"
    | "notFound"
    | "targetSync"
    | "generic";

const CONFLICT_CODES: string[] = [
    "Workflows/Review/StepNotCurrent",
    "Workflows/Review/InvalidState",
    "Workflows/Review/NotOwner",
    "Workflows/Review/AlreadyOwner",
    "Workflows/Review/StepNotTakeable",
    "Workflows/Review/StepNotReassignable",
    "Workflows/Review/ReassignTargetInvalid",
    "Workflows/Review/AlreadyActive"
];

/*
 * R220: how a failed review action maps to dialog behaviour, by the code of the failed `Result`'s
 * error. A failure with no code of its own (`GatewayError.DEFAULT_CODE`) is "generic". Pure.
 */
export const classifyReviewActionError = (error: BaseError<any>): ReviewActionErrorKind => {
    if (CONFLICT_CODES.includes(error.code)) {
        return "conflict";
    }
    if (error.is("Workflows/Review/Validation")) {
        return "validation";
    }
    if (error.is("Workflows/Workflow/NotAuthorized")) {
        return "notAuthorized";
    }
    if (error.is("Workflows/Review/NotFound")) {
        return "notFound";
    }
    // R266: the review was saved, only the content sync failed.
    if (error.is("Workflows/Review/TargetSync")) {
        return "targetSync";
    }
    return "generic";
};
