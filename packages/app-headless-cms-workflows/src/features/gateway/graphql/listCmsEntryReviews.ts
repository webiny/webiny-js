import { ERROR_FIELDS } from "@webiny/workflows/admin/review/gateway/reviewFields.js";
import { REVIEW_WITH_FLAGS_FIELDS } from "@webiny/workflows/admin/review/gateway/reviewFields.js";

export const LIST_CMS_ENTRY_REVIEWS = /* GraphQL */ `
    query ListCmsEntryReviews(
        $scope: WorkflowsReviewListScope!
        $where: CmsEntryReviewListWhere
        $sort: WorkflowsReviewListSort
        $limit: Int
        $after: String
    ) {
        cms {
            listCmsEntryReviews(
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
