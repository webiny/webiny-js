import { ReviewListReadFilterProvider } from "@webiny/workflows/api/features/review/ReviewListReadFilterProvider/index.js";
import { WbPageReviewReadFilter } from "./WbPageReviewReadFilter/index.js";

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
