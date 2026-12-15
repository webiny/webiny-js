import { EntryRevisionAfterDeleteEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntryRevision/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { DeleteTargetReviewsUseCase } from "@webiny/workflows/api/features/review/DeleteTargetReviews/index.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";
import { PersistenceError } from "@webiny/workflows/api/domain/PersistenceError.js";

class DeleteReviewsOnRevisionDeleteImpl implements EntryRevisionAfterDeleteEventHandler.Interface {
    public constructor(
        private deleteTargetReviews: DeleteTargetReviewsUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    public async handle(event: EntryRevisionAfterDeleteEventHandler.Event): Promise<void> {
        const { model, entry } = event.payload;
        const namespace = CmsNamespace.forModel(model)?.toString();
        if (!namespace) {
            return;
        }

        try {
            const deleted = await this.deleteTargetReviews.execute({
                model: namespace,
                targetIds: [entry.entryId],
                targetRevisionId: entry.id
            });
            if (deleted.isFail()) {
                this.logger.error(
                    {
                        err: PersistenceError.sourceOf(deleted.error),
                        model: namespace,
                        targetRevisionId: entry.id
                    },
                    "Could not delete the reviews of a deleted revision; they are left orphaned."
                );
            }
        } catch (error) {
            this.logger.error(
                { err: error, model: namespace, targetRevisionId: entry.id },
                "Could not delete the reviews of a deleted revision; they are left orphaned."
            );
        }
    }
}

export const DeleteReviewsOnRevisionDelete =
    EntryRevisionAfterDeleteEventHandler.createImplementation({
        implementation: DeleteReviewsOnRevisionDeleteImpl,
        dependencies: [DeleteTargetReviewsUseCase, Logger]
    });
