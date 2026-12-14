import { ERROR_FIELDS } from "./reviewFields.js";
import { REVIEW_FIELDS } from "./reviewFields.js";

export const REASSIGN_REVIEW_STEP = /* GraphQL */ `
    mutation ReassignReviewStep($reviewId: ID!, $stepId: ID!, $userId: ID!) {
        workflows {
            reassignReviewStep(reviewId: $reviewId, stepId: $stepId, userId: $userId) {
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
