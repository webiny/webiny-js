import { createFeature } from "@webiny/feature/api";
import { CmsGraphQLSchemaFactory } from "@webiny/api-headless-cms";
import { FeatureFlags } from "@webiny/api-core/features/featureFlags/abstractions.js";
import { WorkflowsFeature as CmsLocalWorkflowsFeature } from "./features/Workflows/index.js";
import { CmsTargetFeature } from "./features/target/feature.js";
import { CmsHooksFeature } from "./features/hooks/feature.js";
import { CmsWrappersFeature } from "./features/wrappers/feature.js";
import { createEntrySystemSchemaExtension } from "./graphql/entrySystemSchema.js";
import { CmsWorkflowsSchemaFactory } from "./graphql/CmsWorkflowsSchemaFactory.js";

export const CmsWorkflowsFeature = createFeature({
    name: "CmsWorkflows",
    register(container) {
        if (!container.resolve(FeatureFlags).get().isEnabled("advancedPublishingWorkflow")) {
            return;
        }

        CmsLocalWorkflowsFeature.register(container);

        CmsTargetFeature.register(container);

        CmsHooksFeature.register(container);

        CmsWrappersFeature.register(container);

        container.register(CmsWorkflowsSchemaFactory);

        container.registerInstance(CmsGraphQLSchemaFactory, {
            execute: () => [createEntrySystemSchemaExtension()]
        });
    }
});
