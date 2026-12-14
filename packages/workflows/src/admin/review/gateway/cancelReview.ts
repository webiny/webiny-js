import { ERROR_FIELDS } from "./reviewFields.js";
import { REVIEW_FIELDS } from "./reviewFields.js";

export const CANCEL_REVIEW = /* GraphQL */ `
    mutation CancelReview($reviewId: ID!) {
        workflows {
            cancelReview(reviewId: $reviewId) {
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
