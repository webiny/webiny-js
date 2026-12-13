import { EntryAfterRepublishEventHandler } from "@webiny/api-headless-cms/features/contentEntry/RepublishEntry/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { CurrentReviewViewer } from "@webiny/api-workflows/features/identity/CurrentReviewViewer/index.js";
import { OverrideReviewUseCase } from "@webiny/api-workflows/features/review/OverrideReview/index.js";
import { hasErrorSource } from "@webiny/api-workflows/domain/hasErrorSource.js";
import { ForcePublishMarkers } from "@webiny/api-workflows/features/publishRule/ForcePublishMarkers/index.js";
import { getCmsNamespace } from "~/utils/appName.js";

/**
 * After a republish. Marks the review of a force published revision `overridden` (force publish spec, section 4).
 * Runs only when the publish rule marked the revision in this publish. A failure (a failed result
 * or a throw, a fact subscriber's included) is logged, not thrown: the entry is already published.
 */
class OverrideReviewOnForcedRepublishImpl implements EntryAfterRepublishEventHandler.Interface {
    public constructor(
        private markers: ForcePublishMarkers.Interface,
        private viewer: CurrentReviewViewer.Interface,
        private overrideReview: OverrideReviewUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    public async handle(event: EntryAfterRepublishEventHandler.Event): Promise<void> {
        const { model, entry } = event.payload;
        const namespace = getCmsNamespace(model);
        if (!namespace || !this.markers.has({ namespace, revisionId: entry.id })) {
            return;
        }

        try {
            const actor = this.viewer.getActor();
            if (actor.isFail()) {
                this.logger.error(
                    { err: actor.error, model: namespace, targetRevisionId: entry.id },
                    "Could not mark the review of a force published entry overridden."
                );
                return;
            }
            const overridden = await this.overrideReview.execute({
                model: namespace,
                targetRevisionId: entry.id,
                actor: actor.value
            });
            if (overridden.isFail()) {
                this.logger.error(
                    {
                        err: hasErrorSource(overridden.error)
                            ? overridden.error.source
                            : overridden.error,
                        model: namespace,
                        targetRevisionId: entry.id
                    },
                    "Could not mark the review of a force published entry overridden."
                );
            }
        } catch (error) {
            this.logger.error(
                { err: error, model: namespace, targetRevisionId: entry.id },
                "Could not mark the review of a force published entry overridden."
            );
        }
    }
}

export const OverrideReviewOnForcedRepublish = EntryAfterRepublishEventHandler.createImplementation(
    {
        implementation: OverrideReviewOnForcedRepublishImpl,
        dependencies: [ForcePublishMarkers, CurrentReviewViewer, OverrideReviewUseCase, Logger]
    }
);
