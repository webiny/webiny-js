import { EntryAfterRepublishEventHandler } from "@webiny/api-headless-cms/features/contentEntry/RepublishEntry/index.js";
import { ForcedPublishReviewOverride } from "@webiny/workflows/api/features/review/ForcedPublishReviewOverride/index.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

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
