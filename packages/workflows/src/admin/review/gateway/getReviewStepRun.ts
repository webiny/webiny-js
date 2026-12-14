import { ERROR_FIELDS } from "./reviewFields.js";
import { STEP_RUN_INFO_FIELDS } from "./reviewFields.js";

export const GET_REVIEW_STEP_RUN = /* GraphQL */ `
    query GetReviewStepRun($reviewId: ID!, $stepId: ID!, $taskId: ID!) {
        workflows {
            getReviewStepRun(reviewId: $reviewId, stepId: $stepId, taskId: $taskId) {
                data {
                    ${STEP_RUN_INFO_FIELDS}
                }
                error {
                    ${ERROR_FIELDS}
                }
            }
        }
    }
`;
