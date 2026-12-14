import { ERROR_FIELDS } from "./reviewFields.js";
import { REVIEW_FIELDS } from "./reviewFields.js";

export const TAKE_OVER_REVIEW_STEP = /* GraphQL */ `
    mutation TakeOverReviewStep($reviewId: ID!, $stepId: ID!, $notifyPreviousOwner: Boolean) {
        workflows {
            takeOverReviewStep(
                reviewId: $reviewId
                stepId: $stepId
                notifyPreviousOwner: $notifyPreviousOwner
            ) {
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
