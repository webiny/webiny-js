import { AssignmentRecords } from "~/api/domain/assignment/AssignmentRecords.js";
import { ReviewViewerPolicy } from "~/api/domain/review/ReviewViewerPolicy.js";
import { Result } from "@webiny/feature/api";
import { ListReviewAssignmentsUseCase } from "~/api/features/assignment/ListReviewAssignments/index.js";
import { ReviewActionGuard } from "../ReviewActionGuard/index.js";
import { AuthorizedGetReviewUseCase as UseCase } from "./abstractions.js";

class AuthorizedGetReviewUseCaseImpl implements UseCase.Interface {
    public constructor(
        private guard: ReviewActionGuard.Interface,
        private listAssignments: ListReviewAssignmentsUseCase.Interface
    ) {}

    public async execute(input: UseCase.Input): UseCase.Return {
        const authorized = await this.guard.authorize({
            reviewId: input.id,
            action: "view this review"
        });
        if (authorized.isFail()) {
            return Result.fail(authorized.error);
        }
        const { review, viewer } = authorized.value;

        const records = await this.listAssignments.execute({ reviewId: review.id });
        if (records.isFail()) {
            return Result.fail(records.error);
        }
        const visible = AssignmentRecords.redact(records.value, viewer.permissions);

        // The guard has proven read access to the target, so the viewer flags apply as they are.
        return Result.ok({
            review: AssignmentRecords.attach(review, visible),
            flags: ReviewViewerPolicy.for(viewer).flagsFor(review, viewer.teamIds)
        });
    }
}

export const AuthorizedGetReviewUseCase = UseCase.createImplementation({
    implementation: AuthorizedGetReviewUseCaseImpl,
    dependencies: [ReviewActionGuard, ListReviewAssignmentsUseCase]
});
