import { ReviewViewerPolicy } from "@webiny/workflows/api/domain/review/ReviewViewerPolicy.js";
import { ReviewActiveOnTrashError } from "@webiny/workflows/api/domain/review/errors.js";
import { Result } from "@webiny/feature/api";
import { CurrentReviewViewer } from "@webiny/workflows/api/features/identity/CurrentReviewViewer/index.js";
import { ListTargetReviewsUseCase } from "@webiny/workflows/api/features/review/ListTargetReviews/index.js";
import { CancelTargetReviewsUseCase } from "@webiny/workflows/api/features/review/CancelTargetReviews/index.js";
import { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import {
    ReviewPersistenceError,
    ReviewTargetNotFoundError
} from "@webiny/workflows/api/domain/review/errors.js";
import { CmsEntryTargetReader } from "~/api/features/target/CmsEntryTargetReader/index.js";
import { CmsEntryAccess } from "~/api/features/target/CmsEntryAccess/index.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";
import { CancelCmsEntryReviewsForDeleteUseCase as UseCase } from "./abstractions.js";

class CancelCmsEntryReviewsForDeleteUseCaseImpl implements UseCase.Interface {
    public constructor(
        private viewer: CurrentReviewViewer.Interface,
        private listTargetReviews: ListTargetReviewsUseCase.Interface,
        private targets: CmsEntryTargetReader.Interface,
        private access: CmsEntryAccess.Interface,
        private cancelTargetReviews: CancelTargetReviewsUseCase.Interface
    ) {}

    public async execute(input: UseCase.Input): UseCase.Return {
        const viewer = await this.viewer.get();
        if (viewer.isFail()) {
            return Result.fail(viewer.error);
        }
        if (CmsNamespace.parse(input.model) === null) {
            return Result.fail(
                new ReviewTargetNotFoundError({ model: input.model, targetId: input.targetId })
            );
        }

        // Model-level check first: the answer must not reveal whether content has a review in
        // progress or exists at all (R86, same as R75).
        let canDeleteAnyEntry: boolean;
        try {
            canDeleteAnyEntry = await this.access.canDeleteAnyEntry(input.model);
        } catch (error) {
            return Result.fail(new ReviewPersistenceError(error));
        }
        if (!canDeleteAnyEntry) {
            return Result.fail(
                new WorkflowsNotAuthorizedError({
                    action: "cancel the review to delete this content"
                })
            );
        }

        const reviews = await this.listTargetReviews.execute({
            model: input.model,
            targetId: input.targetId,
            targetRevisionId: input.targetRevisionId ?? undefined,
            state: "inProgress"
        });
        if (reviews.isFail()) {
            return Result.fail(reviews.error);
        }
        const inProgress = reviews.value;
        if (inProgress.length === 0) {
            return Result.ok([]);
        }

        // Entry permissions (own) and the folder are entry-level: one revision answers for all.
        const targetRevisionId = inProgress[0].targetRevisionId;
        let target: CmsEntryTargetReader.Target | null;
        try {
            target = await this.targets.read({ model: input.model, targetRevisionId });
        } catch (error) {
            return Result.fail(new ReviewPersistenceError(error));
        }
        if (!target || target.entry.entryId !== input.targetId) {
            return Result.fail(
                new ReviewTargetNotFoundError({ model: input.model, targetId: input.targetId })
            );
        }
        let canDelete: boolean;
        try {
            canDelete = await this.access.canDelete(target);
        } catch (error) {
            return Result.fail(new ReviewPersistenceError(error));
        }
        // A user who may delete some content of the model but not this entry gets the answer of an
        // entry without a review, so the answer never shows a review (R86). Nothing is cancelled:
        // the delete that follows runs the CMS checks and refuses this user on its own.
        if (!canDelete) {
            return Result.ok([]);
        }

        /*
         * Deleting does not grant cancelling: every review must be one the viewer may cancel
         * (the requester, or a viewer with reassign), otherwise nothing is cancelled.
         */
        for (const review of inProgress) {
            if (!ReviewViewerPolicy.for(viewer.value).canCancel(review)) {
                return Result.fail(
                    new WorkflowsNotAuthorizedError({
                        action: "cancel the review to delete this content"
                    })
                );
            }
        }

        // The reviews listed above; the engine does not list them again.
        return this.cancelTargetReviews.execute({
            reviews: inProgress,
            actor: viewer.value.actor,
            reason: ReviewActiveOnTrashError.cancelReasonFor(input.action)
        });
    }
}

export const CancelCmsEntryReviewsForDeleteUseCase = UseCase.createImplementation({
    implementation: CancelCmsEntryReviewsForDeleteUseCaseImpl,
    dependencies: [
        CurrentReviewViewer,
        ListTargetReviewsUseCase,
        CmsEntryTargetReader,
        CmsEntryAccess,
        CancelTargetReviewsUseCase
    ]
});
