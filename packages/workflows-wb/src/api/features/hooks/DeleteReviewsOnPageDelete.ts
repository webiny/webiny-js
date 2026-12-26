import { PageAfterDeleteEventHandler } from "@webiny/api-website-builder/features/pages/DeletePage/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { DeleteTargetReviewsUseCase } from "@webiny/workflows/api/features/review/DeleteTargetReviews/index.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";
import { PersistenceError } from "@webiny/workflows/api/domain/PersistenceError.js";

class DeleteReviewsOnPageDeleteImpl implements PageAfterDeleteEventHandler.Interface {
    public constructor(
        private deleteTargetReviews: DeleteTargetReviewsUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    public async handle(event: PageAfterDeleteEventHandler.Event): Promise<void> {
        const { page } = event.payload;

        try {
            const deleted = await this.deleteTargetReviews.execute({
                model: WB_PAGE_NAMESPACE,
                targetIds: [page.entryId]
            });
            if (deleted.isFail()) {
                this.logger.error(
                    {
                        err: PersistenceError.sourceOf(deleted.error),
                        model: WB_PAGE_NAMESPACE,
                        targetId: page.entryId
                    },
                    "Could not delete the reviews of a deleted page; they are left orphaned."
                );
            }
        } catch (error) {
            this.logger.error(
                { err: error, model: WB_PAGE_NAMESPACE, targetId: page.entryId },
                "Could not delete the reviews of a deleted page; they are left orphaned."
            );
        }
    }
}

export const DeleteReviewsOnPageDelete = PageAfterDeleteEventHandler.createImplementation({
    implementation: DeleteReviewsOnPageDeleteImpl,
    dependencies: [DeleteTargetReviewsUseCase, Logger]
});
