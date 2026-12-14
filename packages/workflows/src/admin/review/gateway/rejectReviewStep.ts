import { ERROR_FIELDS } from "./reviewFields.js";
import { REVIEW_FIELDS } from "./reviewFields.js";

export const REJECT_REVIEW_STEP = /* GraphQL */ `
    mutation RejectReviewStep($reviewId: ID!, $stepId: ID!, $comment: String) {
        workflows {
            rejectReviewStep(reviewId: $reviewId, stepId: $stepId, comment: $comment) {
                data {
                    ${REVIEW_FIELDS}
                }
                error {
                    ${ERROR_FIELDS}
                }
            }
        }
    }
`;
