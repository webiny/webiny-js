import { EntryAfterPublishEventHandler } from "@webiny/api-headless-cms/features/contentEntry/PublishEntry/index.js";
import { ForcedPublishReviewOverride } from "@webiny/workflows/api/features/review/ForcedPublishReviewOverride/index.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

/**
 * After a publish. Marks the review of a force published revision `overridden` (force publish spec, section 4).
 * Runs only when the publish rule marked the revision in this publish. A failure (a failed result
 * or a throw, a fact subscriber's included) is logged, not thrown: the entry is already published.
 */
class OverrideReviewOnForcedPublishImpl implements EntryAfterPublishEventHandler.Interface {
    public constructor(private forcedOverride: ForcedPublishReviewOverride.Interface) {}

    public async handle(event: EntryAfterPublishEventHandler.Event): Promise<void> {
        const { model, entry } = event.payload;
        const namespace = CmsNamespace.forModel(model)?.toString();
        if (!namespace) {
            return;
        }

        await this.forcedOverride.override({ namespace, revisionId: entry.id, label: "entry" });
    }
}

export const OverrideReviewOnForcedPublish = EntryAfterPublishEventHandler.createImplementation({
    implementation: OverrideReviewOnForcedPublishImpl,
    dependencies: [ForcedPublishReviewOverride]
});
