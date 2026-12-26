import { ReviewTargetLink } from "@webiny/workflows/api/features/notifications/ReviewTargetLink/index.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";

class WbPageReviewTargetLinkImpl implements ReviewTargetLink.Interface {
    public canLink(model: string): boolean {
        return model === WB_PAGE_NAMESPACE;
    }

    public getPath(params: ReviewTargetLink.Params): string {
        return `/website-builder/pages/editor/${encodeURIComponent(params.targetRevisionId)}`;
    }
}

export const WbPageReviewTargetLink = ReviewTargetLink.createImplementation({
    implementation: WbPageReviewTargetLinkImpl,
    dependencies: []
});
