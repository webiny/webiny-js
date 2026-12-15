import { type Container } from "@webiny/feature/api";
import { createFeature } from "@webiny/feature/api";
import { FeatureFlags } from "@webiny/api-core/features/featureFlags/abstractions.js";
import { WbHooksFeature } from "./features/hooks/feature.js";
import { WbWrappersFeature } from "./features/wrappers/feature.js";
import { WbTargetFeature } from "./features/target/feature.js";
import { WebsiteBuilderPageSchemaFactory } from "./WebsiteBuilderPageSchemaFactory.js";
import { WebsiteBuilderWorkflowsSchemaFactory } from "./graphql/WebsiteBuilderWorkflowsSchemaFactory.js";

export const WebsiteBuilderWorkflowsFeature = createFeature({
    name: "WebsiteBuilderWorkflows",
    register(container: Container) {
        if (!container.resolve(FeatureFlags).get().isEnabled("advancedPublishingWorkflow")) {
            return;
        }

        container.register(WebsiteBuilderPageSchemaFactory);
        container.register(WebsiteBuilderWorkflowsSchemaFactory);

        WbTargetFeature.register(container);
        WbHooksFeature.register(container);
        WbWrappersFeature.register(container);
    }
});
