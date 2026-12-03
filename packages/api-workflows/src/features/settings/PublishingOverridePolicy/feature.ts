import { createFeature } from "@webiny/feature/api";
import { PublishingOverridePolicy } from "./PublishingOverridePolicy.js";

export const PublishingOverridePolicyFeature = createFeature({
    name: "Workflows/PublishingOverridePolicy",
    register(container) {
        container.register(PublishingOverridePolicy);
    }
});
