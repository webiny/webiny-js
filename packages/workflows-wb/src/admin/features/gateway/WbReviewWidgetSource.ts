import { ReviewWidgetSource } from "@webiny/workflows/admin/review/widgetSource/abstractions.js";
import { WbReviewRowProvider } from "./WbReviewRowProvider/abstractions.js";

// The Website Builder part of the shared dashboard widgets (D1): its row provider.
class WbReviewWidgetSourceImpl implements ReviewWidgetSource.Interface {
    constructor(public readonly rowProvider: WbReviewRowProvider.Interface) {}
}

export const WbReviewWidgetSource = ReviewWidgetSource.createImplementation({
    implementation: WbReviewWidgetSourceImpl,
    dependencies: [WbReviewRowProvider]
});
