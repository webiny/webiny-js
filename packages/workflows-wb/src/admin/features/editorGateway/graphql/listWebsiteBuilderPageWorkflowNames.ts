import { ERROR_FIELDS } from "@webiny/workflows/admin/review/gateway/reviewFields.js";

export const LIST_WEBSITE_BUILDER_PAGE_WORKFLOW_NAMES = `
    query ListWebsiteBuilderPageWorkflowNames {
        websiteBuilder {
            listWebsiteBuilderPageWorkflows {
                data {
                    id
                    name
                    models
                    steps {
                        id
                    }
                }
                error {
                    ${ERROR_FIELDS}
                }
            }
        }
    }
`;
