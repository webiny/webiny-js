import { ReviewWidgetSource } from "@webiny/workflows/admin/review/widgetSource/abstractions.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";
import { WbReviewRowProvider } from "./WbReviewRowProvider/abstractions.js";

// The Website Builder part of the shared dashboard widgets (D1): pages, one fixed namespace.
class WbReviewWidgetSourceImpl implements ReviewWidgetSource.Interface {
    constructor(public readonly rowProvider: WbReviewRowProvider.Interface) {}

    listNamespaces(): Promise<string[]> {
        return Promise.resolve([WB_PAGE_NAMESPACE]);
    }
}

export const WbReviewWidgetSource = ReviewWidgetSource.createImplementation({
    implementation: WbReviewWidgetSourceImpl,
    dependencies: [WbReviewRowProvider]
});
