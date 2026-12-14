import { ERROR_FIELDS } from "./reviewFields.js";
import { REVIEW_WITH_FLAGS_AND_ASSIGNMENT_FIELDS } from "./reviewFields.js";

export const GET_REVIEW = /* GraphQL */ `
    query GetReview($id: ID!) {
        workflows {
            getReview(id: $id) {
                data {
                    ${REVIEW_WITH_FLAGS_AND_ASSIGNMENT_FIELDS}
                }
                error {
                    ${ERROR_FIELDS}
                }
            }
        }
    }
`;
