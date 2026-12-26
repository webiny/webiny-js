import { createHash } from "node:crypto";
import { generateAlphaNumericLowerCaseId } from "@webiny/utils";

/**
 * Shared by every record one operation produces, so a reader sees that thirty deletions were one
 * bulk action rather than thirty.
 */
export class CorrelationId {
    private static readonly LENGTH = 12;

    static generate(): string {
        return generateAlphaNumericLowerCaseId(CorrelationId.LENGTH);
    }

    /**
     * The correlation id of one review save. A save can record several facts, such as a final
     * approval (the step, then the review) or an approval that reaches the next step, and each
     * fact arrives as its own event. Every event of one save carries the same saved review, so
     * deriving the id from the review and its change time gives them all the same one without
     * any state kept between events.
     */
    static ofReviewSave(reviewId: string, lastChangedOn: string): string {
        return createHash("sha256")
            .update(`${reviewId}:${lastChangedOn}`)
            .digest("hex")
            .slice(0, CorrelationId.LENGTH);
    }
}
