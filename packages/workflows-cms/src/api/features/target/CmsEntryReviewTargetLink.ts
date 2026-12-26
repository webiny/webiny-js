import { ReviewTargetLink } from "@webiny/workflows/api/features/notifications/ReviewTargetLink/index.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

class CmsEntryReviewTargetLinkImpl implements ReviewTargetLink.Interface {
    public canLink(model: string): boolean {
        return CmsNamespace.parse(model) !== null;
    }

    public getPath(params: ReviewTargetLink.Params): string {
        const modelId = CmsNamespace.parse(params.model)?.modelId ?? params.model;
        return `/cms/content-entries/${encodeURIComponent(modelId)}?id=${encodeURIComponent(params.targetRevisionId)}`;
    }
}

export const CmsEntryReviewTargetLink = ReviewTargetLink.createImplementation({
    implementation: CmsEntryReviewTargetLinkImpl,
    dependencies: []
});
