import { ReviewWidgetSource } from "@webiny/workflows/admin/review/widgetSource/abstractions.js";
import { CmsReviewRowProvider } from "./CmsReviewRowProvider/abstractions.js";

// The CMS part of the shared dashboard widgets (D1): its row provider.
class CmsReviewWidgetSourceImpl implements ReviewWidgetSource.Interface {
    constructor(public readonly rowProvider: CmsReviewRowProvider.Interface) {}
}

export const CmsReviewWidgetSource = ReviewWidgetSource.createImplementation({
    implementation: CmsReviewWidgetSourceImpl,
    dependencies: [CmsReviewRowProvider]
});
