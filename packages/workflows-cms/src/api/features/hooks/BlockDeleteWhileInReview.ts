import { EntryBeforeDeleteEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { GetBoundWorkflowUseCase } from "@webiny/workflows/api/features/workflow/GetBoundWorkflow/index.js";
import { ListTargetReviewsUseCase } from "@webiny/workflows/api/features/review/ListTargetReviews/index.js";
import { ReviewActiveOnTrashError } from "@webiny/workflows/api/domain/review/errors.js";
import { toBlockingReview } from "@webiny/workflows/api/domain/review/toBlockingReview.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

/**
 * Trash and permanent delete of a CMS entry are refused while any revision has an in-progress
 * review (D134, R73): `permanent: false` is the trash, `true` the delete. The admin confirms by
 * calling `CancelCmsEntryReviewsForDelete` and repeating the action. Bound models only.
 */
class BlockDeleteWhileInReviewImpl implements EntryBeforeDeleteEventHandler.Interface {
    public constructor(
        private getBoundWorkflow: GetBoundWorkflowUseCase.Interface,
        private listTargetReviews: ListTargetReviewsUseCase.Interface
    ) {}

    public async handle(event: EntryBeforeDeleteEventHandler.Event): Promise<void> {
        const { model, entry, permanent } = event.payload;
        const namespace = CmsNamespace.forModel(model)?.toString();
        if (!namespace) {
            return;
        }

        const bound = await this.getBoundWorkflow.execute({ model: namespace });
        if (bound.isFail()) {
            throw bound.error;
        }
        if (!bound.value) {
            return;
        }

        const reviews = await this.listTargetReviews.execute({
            model: namespace,
            targetId: entry.entryId,
            state: "inProgress"
        });
        if (reviews.isFail()) {
            throw reviews.error;
        }
        const inProgress = reviews.value;
        if (inProgress.length === 0) {
            return;
        }

        throw new ReviewActiveOnTrashError({
            model: namespace,
            action: permanent ? "delete" : "trash",
            reviews: inProgress.map(toBlockingReview)
        });
    }
}

export const BlockDeleteWhileInReview = EntryBeforeDeleteEventHandler.createImplementation({
    implementation: BlockDeleteWhileInReviewImpl,
    dependencies: [GetBoundWorkflowUseCase, ListTargetReviewsUseCase]
});
