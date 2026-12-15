import { createFeature } from "@webiny/feature/admin";
import { WbReviewPageCacheWriter } from "./WbReviewPageCacheWriter.js";

export const WbReviewCacheFeature = createFeature({
    name: "WebsiteBuilder/Workflows/ReviewCache",
    register(container) {
        container.register(WbReviewPageCacheWriter).inSingletonScope();
    }
});
