import { ERROR_FIELDS } from "./reviewFields.js";
import { REVIEW_FIELDS } from "./reviewFields.js";

export const START_REVIEW_STEP = /* GraphQL */ `
    mutation StartReviewStep($reviewId: ID!, $stepId: ID!) {
        workflows {
            startReviewStep(reviewId: $reviewId, stepId: $stepId) {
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
