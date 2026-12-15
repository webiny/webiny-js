import { ERROR_FIELDS } from "./reviewFields.js";
import { REVIEW_WITH_FLAGS_FIELDS } from "./reviewFields.js";

export const LIST_REVIEWS_ACROSS_APPS = `
    query ListReviewsAcrossApps(
        $scope: WorkflowsReviewsAcrossAppsScope!
        $where: WorkflowsReviewsAcrossAppsWhere
        $sort: WorkflowsReviewListSort
        $limit: Int
        $after: String
    ) {
        workflows {
            listReviewsAcrossApps(
                scope: $scope
                where: $where
                sort: $sort
                limit: $limit
                after: $after
            ) {
                data {
                    ${REVIEW_WITH_FLAGS_FIELDS}
                }
                meta {
                    cursor
                    hasMoreItems
                }
                error {
                    ${ERROR_FIELDS}
                }
            }
        }
    }
`;
