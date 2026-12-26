import { createFeature } from "@webiny/feature/admin";
import { WbReviewContentAdapter as AdapterAbstraction } from "./WbReviewContentAdapter/abstractions.js";
import { WbReviewRowProvider as RowProviderAbstraction } from "./WbReviewRowProvider/abstractions.js";
import { WbReviewContentAdapter } from "./WbReviewContentAdapter/WbReviewContentAdapter.js";
import { ReviewContentAdapter } from "@webiny/workflows/admin/review/content/abstractions.js";
import { WbReviewGateway } from "./WbReviewGateway/WbReviewGateway.js";
import { WbReviewRowProvider } from "./WbReviewRowProvider/WbReviewRowProvider.js";
import { WbReviewWidgetSource } from "./WbReviewWidgetSource.js";

export const WbReviewFeature = createFeature({
    name: "WebsiteBuilderWorkflows/Review",
    register(container) {
        container.register(WbReviewGateway).inSingletonScope();
        container.register(WbReviewContentAdapter).inSingletonScope();
        container.registerFactory(ReviewContentAdapter, () => {
            return container.resolve(AdapterAbstraction);
        });
        container.register(WbReviewRowProvider).inSingletonScope();
        container.register(WbReviewWidgetSource).inSingletonScope();
    },
    resolve(container) {
        return {
            contentAdapter: container.resolve(AdapterAbstraction),
            rowProvider: container.resolve(RowProviderAbstraction)
        };
    }
});
