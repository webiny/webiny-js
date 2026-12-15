import { EntryAfterRepublishEventHandler } from "@webiny/api-headless-cms/features/contentEntry/RepublishEntry/index.js";
import { ForcedPublishReviewOverride } from "@webiny/workflows/api/features/review/ForcedPublishReviewOverride/index.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

/**
 * After a republish. Marks the review of a force published revision `overridden` (force publish spec, section 4).
 * Runs only when the publish rule marked the revision in this publish. A failure (a failed result
 * or a throw, a fact subscriber's included) is logged, not thrown: the entry is already published.
 */
class OverrideReviewOnForcedRepublishImpl implements EntryAfterRepublishEventHandler.Interface {
    public constructor(private forcedOverride: ForcedPublishReviewOverride.Interface) {}

    public async handle(event: EntryAfterRepublishEventHandler.Event): Promise<void> {
        const { model, entry } = event.payload;
        const namespace = CmsNamespace.forModel(model)?.toString();
        if (!namespace) {
            return;
        }

        await this.forcedOverride.override({ namespace, revisionId: entry.id, label: "entry" });
    }
}

export const OverrideReviewOnForcedRepublish = EntryAfterRepublishEventHandler.createImplementation(
    {
        implementation: OverrideReviewOnForcedRepublishImpl,
        dependencies: [ForcedPublishReviewOverride]
    }
);
