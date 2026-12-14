import type { BaseError } from "@webiny/feature/admin";
import type { ReviewActiveOnTrashErrorData } from "~/shared/review/errors.js";
import { ReviewErrorCode } from "~/shared/review/errors.js";

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

function isBlockingReview(value: unknown): boolean {
    if (!isRecord(value)) {
        return false;
    }

    const hasStrings = [
        "reviewId",
        "model",
        "targetId",
        "targetRevisionId",
        "title",
        "stepName"
    ].every(key => typeof value[key] === "string");
    const hasNumbers = ["stepPosition", "stepCount"].every(key => typeof value[key] === "number");

    return hasStrings && hasNumbers;
}

function isActiveReviewOnTrashData(value: unknown): value is ReviewActiveOnTrashErrorData {
    if (!isRecord(value)) {
        return false;
    }
    if (typeof value.model !== "string") {
        return false;
    }
    if (value.action !== "trash" && value.action !== "delete") {
        return false;
    }
    if (!Array.isArray(value.reviews) || value.reviews.length === 0) {
        return false;
    }

    return value.reviews.every(isBlockingReview);
}

/*
 * Returns the data of the server refusal `Workflows/Review/ActiveReviewOnTrash`, or `null` for any
 * other code and malformed data (R205: those are passed on unchanged). Pure.
 */
export const parseActiveReviewOnTrash = (
    error: BaseError<any>
): ReviewActiveOnTrashErrorData | null => {
    if (!error.is(ReviewErrorCode.ActiveReviewOnTrash)) {
        return null;
    }
    if (!isActiveReviewOnTrashData(error.data)) {
        return null;
    }

    return error.data;
};
