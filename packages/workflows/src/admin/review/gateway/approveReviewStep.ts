import { ERROR_FIELDS } from "./reviewFields.js";
import { REVIEW_FIELDS } from "./reviewFields.js";

export const APPROVE_REVIEW_STEP = /* GraphQL */ `
    mutation ApproveReviewStep($reviewId: ID!, $stepId: ID!, $comment: String) {
        workflows {
            approveReviewStep(reviewId: $reviewId, stepId: $stepId, comment: $comment) {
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
