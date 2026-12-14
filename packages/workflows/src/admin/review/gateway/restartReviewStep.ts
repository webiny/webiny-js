import { ERROR_FIELDS } from "./reviewFields.js";
import { REVIEW_FIELDS } from "./reviewFields.js";

export const RESTART_REVIEW_STEP = /* GraphQL */ `
    mutation RestartReviewStep($reviewId: ID!, $stepId: ID!) {
        workflows {
            restartReviewStep(reviewId: $reviewId, stepId: $stepId) {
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
