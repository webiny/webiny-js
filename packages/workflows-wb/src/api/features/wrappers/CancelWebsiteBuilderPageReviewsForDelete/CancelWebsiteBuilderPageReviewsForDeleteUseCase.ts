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
import { WbPageTargetReader } from "~/api/features/target/WbPageTargetReader/index.js";
import { WbPageAccess } from "~/api/features/target/WbPageAccess/index.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";
import { CancelWebsiteBuilderPageReviewsForDeleteUseCase as UseCase } from "./abstractions.js";

class CancelWebsiteBuilderPageReviewsForDeleteUseCaseImpl implements UseCase.Interface {
    public constructor(
        private viewer: CurrentReviewViewer.Interface,
        private listTargetReviews: ListTargetReviewsUseCase.Interface,
        private targets: WbPageTargetReader.Interface,
        private access: WbPageAccess.Interface,
        private cancelTargetReviews: CancelTargetReviewsUseCase.Interface
    ) {}

    public async execute(input: UseCase.Input): UseCase.Return {
        const viewer = await this.viewer.get();
        if (viewer.isFail()) {
            return Result.fail(viewer.error);
        }

        // Entity-level check first: the answer must not reveal whether a page has a review in
        // progress or exists at all (R86, same as R75).
        let canDeleteAnyPage: boolean;
        try {
            canDeleteAnyPage = await this.access.canDeleteAnyPage();
        } catch (error) {
            return Result.fail(new ReviewPersistenceError(error));
        }
        if (!canDeleteAnyPage) {
            return Result.fail(
                new WorkflowsNotAuthorizedError({
                    action: "cancel the review to delete this content"
                })
            );
        }

        const reviews = await this.listTargetReviews.execute({
            model: WB_PAGE_NAMESPACE,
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

        // Page permissions (own) and the folder are page-level: one revision answers for all.
        const targetRevisionId = inProgress[0].targetRevisionId;
        let target: WbPageTargetReader.Target | null;
        try {
            target = await this.targets.read({ model: WB_PAGE_NAMESPACE, targetRevisionId });
        } catch (error) {
            return Result.fail(new ReviewPersistenceError(error));
        }
        if (!target || target.page.entryId !== input.targetId) {
            return Result.fail(
                new ReviewTargetNotFoundError({
                    model: WB_PAGE_NAMESPACE,
                    targetId: input.targetId
                })
            );
        }
        let canDelete: boolean;
        try {
            canDelete = await this.access.canDelete(target);
        } catch (error) {
            return Result.fail(new ReviewPersistenceError(error));
        }
        // A user who may delete some pages but not this one gets the answer of a page without a
        // review, so the answer never shows a review (R86). Nothing is cancelled: the delete that
        // follows runs the Website Builder checks and refuses this user on its own.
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

export const CancelWebsiteBuilderPageReviewsForDeleteUseCase = UseCase.createImplementation({
    implementation: CancelWebsiteBuilderPageReviewsForDeleteUseCaseImpl,
    dependencies: [
        CurrentReviewViewer,
        ListTargetReviewsUseCase,
        WbPageTargetReader,
        WbPageAccess,
        CancelTargetReviewsUseCase
    ]
});
