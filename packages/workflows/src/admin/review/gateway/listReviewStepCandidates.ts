import { ERROR_FIELDS } from "./reviewFields.js";
import { STEP_CANDIDATE_FIELDS } from "./reviewFields.js";

export const LIST_REVIEW_STEP_CANDIDATES = /* GraphQL */ `
    query ListReviewStepCandidates($reviewId: ID!, $stepId: ID!) {
        workflows {
            listReviewStepCandidates(reviewId: $reviewId, stepId: $stepId) {
                data {
                    ${STEP_CANDIDATE_FIELDS}
                }
                error {
                    ${ERROR_FIELDS}
                }
            }
        }
    }
`;
