import { AssignmentRecords } from "@webiny/workflows/api/domain/assignment/AssignmentRecords.js";
import { ReviewViewerPolicy } from "@webiny/workflows/api/domain/review/ReviewViewerPolicy.js";
import { Result } from "@webiny/feature/api";
import { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import { ReviewPersistenceError } from "@webiny/workflows/api/domain/review/errors.js";
import { CurrentReviewViewer } from "@webiny/workflows/api/features/identity/CurrentReviewViewer/index.js";
import { GetTargetReviewUseCase } from "@webiny/workflows/api/features/review/GetTargetReview/index.js";
import { ListReviewAssignmentsUseCase } from "@webiny/workflows/api/features/assignment/ListReviewAssignments/index.js";
import { WbPageTargetReader } from "~/api/features/target/WbPageTargetReader/index.js";
import { WbPageAccess } from "~/api/features/target/WbPageAccess/index.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";
import { GetWebsiteBuilderPageTargetReviewUseCase as UseCase } from "./abstractions.js";

class GetWebsiteBuilderPageTargetReviewUseCaseImpl implements UseCase.Interface {
    public constructor(
        private viewer: CurrentReviewViewer.Interface,
        private targets: WbPageTargetReader.Interface,
        private access: WbPageAccess.Interface,
        private getTargetReview: GetTargetReviewUseCase.Interface,
        private listAssignments: ListReviewAssignmentsUseCase.Interface
    ) {}

    public async execute(input: UseCase.Input): UseCase.Return {
        let viewer: Awaited<CurrentReviewViewer.Return>;
        try {
            viewer = await this.viewer.get();
        } catch (error) {
            return Result.fail(new ReviewPersistenceError(error));
        }
        if (viewer.isFail()) {
            return Result.fail(viewer.error);
        }

        let canRead: boolean;
        try {
            const target = await this.targets.read({
                model: WB_PAGE_NAMESPACE,
                targetRevisionId: input.targetRevisionId
            });
            canRead = !!target && (await this.access.canRead(target));
        } catch (error) {
            return Result.fail(new ReviewPersistenceError(error));
        }
        if (!canRead) {
            return Result.fail(new WorkflowsNotAuthorizedError({ action: "view this review" }));
        }

        const review = await this.getTargetReview.execute({
            model: WB_PAGE_NAMESPACE,
            targetRevisionId: input.targetRevisionId
        });
        if (review.isFail()) {
            return Result.fail(review.error);
        }
        if (!review.value) {
            return Result.ok(null);
        }

        const assignments = await this.listAssignments.execute({ reviewId: review.value.id });
        if (assignments.isFail()) {
            return Result.fail(assignments.error);
        }

        const visible = AssignmentRecords.from(assignments.value).visibleTo(
            viewer.value.permissions
        );
        return Result.ok({
            review: visible.attachTo(review.value),
            flags: ReviewViewerPolicy.for(viewer.value).flagsFor(review.value, viewer.value.teamIds)
        });
    }
}

export const GetWebsiteBuilderPageTargetReviewUseCase = UseCase.createImplementation({
    implementation: GetWebsiteBuilderPageTargetReviewUseCaseImpl,
    dependencies: [
        CurrentReviewViewer,
        WbPageTargetReader,
        WbPageAccess,
        GetTargetReviewUseCase,
        ListReviewAssignmentsUseCase
    ]
});
