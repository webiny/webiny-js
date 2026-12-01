import { PageAfterPublishEventHandler } from "@webiny/api-website-builder/features/pages/PublishPage/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { CurrentReviewViewer } from "@webiny/api-workflows/features/identity/CurrentReviewViewer/index.js";
import { OverrideReviewUseCase } from "@webiny/api-workflows/features/review/OverrideReview/index.js";
import { hasErrorSource } from "@webiny/api-workflows/domain/hasErrorSource.js";
import { ForcePublishMarkers } from "@webiny/api-headless-cms-workflows/features/publishRule/ForcePublishMarkers/index.js";
import { WB_PAGE_NAMESPACE } from "~/constants.js";

/**
 * After a page publish. Marks the review of a force published page revision `overridden` (force
 * publish spec, section 4). Runs only when the page publish rule marked the revision in this
 * publish. A failure (a failed result or a throw) is logged, not thrown: the page is already
 * published.
 */
class OverrideReviewOnForcedPagePublishImpl implements PageAfterPublishEventHandler.Interface {
    public constructor(
        private markers: ForcePublishMarkers.Interface,
        private viewer: CurrentReviewViewer.Interface,
        private overrideReview: OverrideReviewUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    public async handle(event: PageAfterPublishEventHandler.Event): Promise<void> {
        const { page } = event.payload;
        if (!this.markers.has({ namespace: WB_PAGE_NAMESPACE, revisionId: page.id })) {
            return;
        }

        try {
            const actor = this.viewer.getActor();
            if (actor.isFail()) {
                this.logger.error(
                    { err: actor.error, model: WB_PAGE_NAMESPACE, targetRevisionId: page.id },
                    "Could not mark the review of a force published page overridden."
                );
                return;
            }
            const overridden = await this.overrideReview.execute({
                model: WB_PAGE_NAMESPACE,
                targetRevisionId: page.id,
                actor: actor.value
            });
            if (overridden.isFail()) {
                this.logger.error(
                    {
                        err: hasErrorSource(overridden.error)
                            ? overridden.error.source
                            : overridden.error,
                        model: WB_PAGE_NAMESPACE,
                        targetRevisionId: page.id
                    },
                    "Could not mark the review of a force published page overridden."
                );
            }
        } catch (error) {
            this.logger.error(
                { err: error, model: WB_PAGE_NAMESPACE, targetRevisionId: page.id },
                "Could not mark the review of a force published page overridden."
            );
        }
    }
}

export const OverrideReviewOnForcedPagePublish = PageAfterPublishEventHandler.createImplementation({
    implementation: OverrideReviewOnForcedPagePublishImpl,
    dependencies: [ForcePublishMarkers, CurrentReviewViewer, OverrideReviewUseCase, Logger]
});
