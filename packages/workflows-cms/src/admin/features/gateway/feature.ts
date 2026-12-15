import { createFeature } from "@webiny/feature/admin";
import { CmsReviewRowProvider as RowProviderAbstraction } from "./CmsReviewRowProvider/abstractions.js";
import { CmsReviewRowProvider } from "./CmsReviewRowProvider/CmsReviewRowProvider.js";
import { CmsReviewWidgetSource } from "./CmsReviewWidgetSource.js";
import { CmsReviewContentAdapter as AdapterAbstraction } from "./CmsReviewContentAdapter/abstractions.js";
import { CmsReviewContentAdapter } from "./CmsReviewContentAdapter/CmsReviewContentAdapter.js";
import { ReviewContentAdapter } from "@webiny/workflows/admin/review/content/abstractions.js";
import { CmsReviewGateway } from "./CmsReviewGateway/CmsReviewGateway.js";

/*
 * The CMS review registrations: the review gateway under the shared `ReviewAppGateway` token
 * (R347), the content adapter, the Content Reviews row provider, the dashboard widget source
 * (D1) and the shared content adapter registration the websocket handlers use.
 */
export const CmsReviewFeature = createFeature({
    name: "CmsWorkflows/Review",
    register(container) {
        container.register(CmsReviewGateway).inSingletonScope();
        container.register(CmsReviewContentAdapter).inSingletonScope();
        // The shared websocket handlers pick the adapter by namespace.
        container.registerFactory(ReviewContentAdapter, () => {
            return container.resolve(AdapterAbstraction);
        });
        container.register(CmsReviewRowProvider).inSingletonScope();
        container.register(CmsReviewWidgetSource).inSingletonScope();
    },
    resolve(container) {
        return {
            contentAdapter: container.resolve(AdapterAbstraction),
            rowProvider: container.resolve(RowProviderAbstraction)
        };
    }
});
