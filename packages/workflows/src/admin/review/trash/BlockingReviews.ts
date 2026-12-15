import type { WorkflowBlockingReview } from "~/shared/workflow/WorkflowBlockingReview.js";
import type { ReviewActiveOnTrashErrorData } from "~/shared/review/errors.js";
import type { BaseError } from "@webiny/feature/admin";
import { ReviewErrorCode } from "~/shared/review/errors.js";
import type { ActiveReviewWarningDialogParams } from "./ActiveReviewGuard/abstractions.js";
import type { ActiveReviewWarningInitParams } from "./ActiveReviewWarningPresenter/abstractions.js";

export const ACTIVE_REVIEW_WARNING_TITLE = "Review in progress";

export const ACTIVE_REVIEW_WARNING_BUSY_LABEL = "Processing...";

export class BlockingReviews {
    private static readonly TRASH_BODY =
        "This content has a review in progress. Trashing it cancels the review.";

    private static readonly DELETE_BODY =
        "This content has a review in progress. Deleting it cancels the review.";

    static distinctTargets(reviews: WorkflowBlockingReview[]): WorkflowBlockingReview[] {
        const seen = new Set<string>();
        const targets: WorkflowBlockingReview[] = [];

        for (const review of reviews) {
            const key = `${review.model}::${review.targetId}`;
            if (seen.has(key)) {
                continue;
            }
            seen.add(key);
            targets.push(review);
        }

        return targets;
    }

    static merge(collected: ReviewActiveOnTrashErrorData[]): WorkflowBlockingReview[] {
        const seen = new Set<string>();
        const reviews: WorkflowBlockingReview[] = [];

        for (const data of collected) {
            for (const review of data.reviews) {
                if (seen.has(review.reviewId)) {
                    continue;
                }
                seen.add(review.reviewId);
                reviews.push(review);
            }
        }

        return reviews;
    }

    static parse(error: BaseError<any>): ReviewActiveOnTrashErrorData | null {
        if (!error.is(ReviewErrorCode.ActiveReviewOnTrash)) {
            return null;
        }
        if (!BlockingReviews.isActiveReviewOnTrashData(error.data)) {
            return null;
        }

        return error.data;
    }

    static warning(
        input: Pick<ActiveReviewWarningDialogParams, "reviews" | "action">
    ): ActiveReviewWarningInitParams {
        const body =
            input.action === "trash" ? BlockingReviews.TRASH_BODY : BlockingReviews.DELETE_BODY;
        const reviews = input.reviews.map(BlockingReviews.formatReview);

        return { title: ACTIVE_REVIEW_WARNING_TITLE, body, reviews };
    }

    private static isRecord(value: unknown): value is Record<string, unknown> {
        return typeof value === "object" && value !== null;
    }

    private static isBlockingReview(value: unknown): boolean {
        if (!BlockingReviews.isRecord(value)) {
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
        const hasNumbers = ["stepPosition", "stepCount"].every(
            key => typeof value[key] === "number"
        );

        return hasStrings && hasNumbers;
    }

    private static isActiveReviewOnTrashData(
        value: unknown
    ): value is ReviewActiveOnTrashErrorData {
        if (!BlockingReviews.isRecord(value)) {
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

        return value.reviews.every(BlockingReviews.isBlockingReview);
    }

    private static formatReview(review: WorkflowBlockingReview): string {
        const position = `Step ${review.stepPosition} of ${review.stepCount}`;
        const step = review.stepName ? ` (${review.stepName})` : "";
        return `${review.title} · ${position}${step}`;
    }
}
