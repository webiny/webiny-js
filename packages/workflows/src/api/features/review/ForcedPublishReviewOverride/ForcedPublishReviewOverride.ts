import { Logger } from "@webiny/api-core/features/logger/index.js";
import { ForcedPublishReviewOverride as ForcedPublishReviewOverrideAbstraction } from "./abstractions.js";
import { CurrentReviewViewer } from "~/api/features/identity/CurrentReviewViewer/index.js";
import { OverrideReviewUseCase } from "~/api/features/review/OverrideReview/index.js";
import { ForcePublishMarkers } from "~/api/features/publishRule/ForcePublishMarkers/index.js";
import { PersistenceError } from "~/api/domain/PersistenceError.js";

class ForcedPublishReviewOverrideImpl implements ForcedPublishReviewOverrideAbstraction.Interface {
    public constructor(
        private markers: ForcePublishMarkers.Interface,
        private viewer: CurrentReviewViewer.Interface,
        private overrideReview: OverrideReviewUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    public async override(params: ForcedPublishReviewOverrideAbstraction.Params): Promise<void> {
        const { namespace, revisionId, label } = params;
        if (!this.markers.has({ namespace, revisionId })) {
            return;
        }

        const message = `Could not mark the review of a force published ${label} overridden.`;
        try {
            const actor = this.viewer.getActor();
            if (actor.isFail()) {
                this.logger.error(
                    { err: actor.error, model: namespace, targetRevisionId: revisionId },
                    message
                );
                return;
            }
            const overridden = await this.overrideReview.execute({
                model: namespace,
                targetRevisionId: revisionId,
                actor: actor.value
            });
            if (overridden.isFail()) {
                this.logger.error(
                    {
                        err: PersistenceError.sourceOf(overridden.error),
                        model: namespace,
                        targetRevisionId: revisionId
                    },
                    message
                );
            }
        } catch (error) {
            this.logger.error(
                { err: error, model: namespace, targetRevisionId: revisionId },
                message
            );
        }
    }
}

export const ForcedPublishReviewOverride =
    ForcedPublishReviewOverrideAbstraction.createImplementation({
        implementation: ForcedPublishReviewOverrideImpl,
        dependencies: [ForcePublishMarkers, CurrentReviewViewer, OverrideReviewUseCase, Logger]
    });
