import { createFeature } from "@webiny/feature/admin";
import { CmsReviewCacheWriter } from "./cache/CmsReviewCacheWriter.js";
import { CmsReviewEntriesCacheProviderDecorator } from "./cache/CmsReviewEntriesCacheProviderDecorator.js";

export const CmsWorkflowsCacheFeature = createFeature({
    name: "CmsWorkflows/Cache",
    register(container) {
        container.register(CmsReviewCacheWriter);
        container.registerDecorator(CmsReviewEntriesCacheProviderDecorator);
    }
});
