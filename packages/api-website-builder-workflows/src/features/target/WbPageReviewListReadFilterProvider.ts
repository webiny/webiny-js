import { ReviewListReadFilterProvider } from "@webiny/api-workflows/features/review/ReviewListReadFilterProvider/index.js";
import { WbPageReviewReadFilter } from "./WbPageReviewReadFilter/index.js";

/**
 * The `wb.page` part of the review list across apps (D1, C1): the read filter of the page review
 * list. Permissions and folder rules only.
 */
class WbPageReviewListReadFilterProviderImpl implements ReviewListReadFilterProvider.Interface {
    public constructor(private readFilter: WbPageReviewReadFilter.Interface) {}

    public build(): ReviewListReadFilterProvider.Return {
        return this.readFilter.build();
    }
}

export const WbPageReviewListReadFilterProvider = ReviewListReadFilterProvider.createImplementation(
    {
        implementation: WbPageReviewListReadFilterProviderImpl,
        dependencies: [WbPageReviewReadFilter]
    }
);
