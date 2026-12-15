import { PageAfterPublishEventHandler } from "@webiny/api-website-builder/features/pages/PublishPage/index.js";
import { ForcedPublishReviewOverride } from "@webiny/workflows/api/features/review/ForcedPublishReviewOverride/index.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";

/**
 * After a page publish. Marks the review of a force published page revision `overridden` (force
 * publish spec, section 4). Runs only when the page publish rule marked the revision in this
 * publish. A failure (a failed result or a throw) is logged, not thrown: the page is already
 * published.
 */
class OverrideReviewOnForcedPagePublishImpl implements PageAfterPublishEventHandler.Interface {
    public constructor(private forcedOverride: ForcedPublishReviewOverride.Interface) {}

    public async handle(event: PageAfterPublishEventHandler.Event): Promise<void> {
        const { page } = event.payload;
        await this.forcedOverride.override({
            namespace: WB_PAGE_NAMESPACE,
            revisionId: page.id,
            label: "page"
        });
    }
}

export const OverrideReviewOnForcedPagePublish = PageAfterPublishEventHandler.createImplementation({
    implementation: OverrideReviewOnForcedPagePublishImpl,
    dependencies: [ForcedPublishReviewOverride]
});
