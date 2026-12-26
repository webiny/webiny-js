import { ReviewViewerPolicy } from "@webiny/workflows/api/domain/review/ReviewViewerPolicy.js";
import { ReviewActiveOnTrashError } from "@webiny/workflows/api/domain/review/errors.js";
import { Result } from "@webiny/feature/api";
import { CurrentReviewViewer } from "@webiny/workflows/api/features/identity/CurrentReviewViewer/index.js";
import { ListTargetReviewsUseCase } from "@webiny/workflows/api/features/review/ListTargetReviews/index.js";
import { CancelTargetReviewsUseCase } from "@webiny/workflows/api/features/review/CancelTargetReviews/index.js";
import { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import { ReviewPersistenceError } from "@webiny/workflows/api/domain/review/errors.js";
import { ReviewTargetNotFoundError } from "@webiny/workflows/api/domain/review/errors.js";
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
        if (!canDelete) {
            return Result.ok([]);
        }

        for (const review of inProgress) {
            if (!ReviewViewerPolicy.for(viewer.value).canCancel(review)) {
                return Result.fail(
                    new WorkflowsNotAuthorizedError({
                        action: "cancel the review to delete this content"
                    })
                );
            }
        }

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
