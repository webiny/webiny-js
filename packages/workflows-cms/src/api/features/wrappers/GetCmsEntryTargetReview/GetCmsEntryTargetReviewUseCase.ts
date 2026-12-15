import { AssignmentRecords } from "@webiny/workflows/api/domain/assignment/AssignmentRecords.js";
import { ReviewViewerPolicy } from "@webiny/workflows/api/domain/review/ReviewViewerPolicy.js";
import { Result } from "@webiny/feature/api";
import { CurrentReviewViewer } from "@webiny/workflows/api/features/identity/CurrentReviewViewer/index.js";
import { GetTargetReviewUseCase } from "@webiny/workflows/api/features/review/GetTargetReview/index.js";
import { ListReviewAssignmentsUseCase } from "@webiny/workflows/api/features/assignment/ListReviewAssignments/index.js";
import { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import { ReviewPersistenceError } from "@webiny/workflows/api/domain/review/errors.js";
import { ReviewTargetNotFoundError } from "@webiny/workflows/api/domain/review/errors.js";
import { CmsEntryTargetReader } from "~/api/features/target/CmsEntryTargetReader/index.js";
import { CmsEntryAccess } from "~/api/features/target/CmsEntryAccess/index.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";
import { GetCmsEntryTargetReviewUseCase as UseCase } from "./abstractions.js";

class GetCmsEntryTargetReviewUseCaseImpl implements UseCase.Interface {
    public constructor(
        private viewer: CurrentReviewViewer.Interface,
        private targets: CmsEntryTargetReader.Interface,
        private access: CmsEntryAccess.Interface,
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

        if (CmsNamespace.parse(input.model) === null) {
            return Result.fail(
                new ReviewTargetNotFoundError({
                    model: input.model,
                    targetRevisionId: input.targetRevisionId
                })
            );
        }

        let canRead: boolean;
        try {
            const target = await this.targets.read({
                model: input.model,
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
            model: input.model,
            targetRevisionId: input.targetRevisionId
        });
        if (review.isFail()) {
            return Result.fail(review.error);
        }
        if (!review.value) {
            return Result.ok(null);
        }

        const records = await this.listAssignments.execute({ reviewId: review.value.id });
        if (records.isFail()) {
            return Result.fail(records.error);
        }
        const visible = AssignmentRecords.redact(records.value, viewer.value.permissions);
        return Result.ok({
            review: AssignmentRecords.attach(review.value, visible),
            flags: ReviewViewerPolicy.for(viewer.value).flagsFor(review.value, viewer.value.teamIds)
        });
    }
}

export const GetCmsEntryTargetReviewUseCase = UseCase.createImplementation({
    implementation: GetCmsEntryTargetReviewUseCaseImpl,
    dependencies: [
        CurrentReviewViewer,
        CmsEntryTargetReader,
        CmsEntryAccess,
        GetTargetReviewUseCase,
        ListReviewAssignmentsUseCase
    ]
});
