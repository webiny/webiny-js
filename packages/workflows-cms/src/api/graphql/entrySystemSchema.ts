import { CmsGraphQLSchemaPlugin } from "@webiny/api-headless-cms/plugins/index.js";

export const createEntrySystemSchemaExtension = () => {
    return new CmsGraphQLSchemaPlugin({
        typeDefs: `
            type CmsEntrySystemWorkflow {
                workflowId: String
                reviewState: String
                stepId: String
                stepName: String
                stepState: String
            }

            extend type CmsEntrySystem {
                workflow: CmsEntrySystemWorkflow
            }
        `
    });
};
