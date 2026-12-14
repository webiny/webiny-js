import { Result } from "@webiny/feature/api";
import { GetReviewStepRunUseCase } from "~/api/features/stepRun/GetReviewStepRun/index.js";
import { canViewStepRunByPermission } from "~/api/domain/review/canViewStepRunByPermission.js";
import { WorkflowsNotAuthorizedError } from "~/api/domain/permissions/errors.js";
import { ReviewActionGuard } from "../ReviewActionGuard/index.js";
import { AuthorizedGetReviewStepRunUseCase as UseCase } from "./abstractions.js";

const ACTION = "view a step run";

class AuthorizedGetReviewStepRunUseCaseImpl implements UseCase.Interface {
    public constructor(
        private guard: ReviewActionGuard.Interface,
        private getStepRun: GetReviewStepRunUseCase.Interface
    ) {}

    public async execute(input: UseCase.Input): UseCase.Return {
        const authorized = await this.guard.authorize({
            reviewId: input.reviewId,
            action: ACTION
        });
        if (authorized.isFail()) {
            return Result.fail(authorized.error);
        }

        // Operators only (R258): the requester is not exempt.
        const { viewer } = authorized.value;
        if (!canViewStepRunByPermission(viewer)) {
            return Result.fail(new WorkflowsNotAuthorizedError({ action: ACTION }));
        }

        return this.getStepRun.execute({
            reviewId: input.reviewId,
            stepId: input.stepId,
            taskId: input.taskId
        });
    }
}

export const AuthorizedGetReviewStepRunUseCase = UseCase.createImplementation({
    implementation: AuthorizedGetReviewStepRunUseCaseImpl,
    dependencies: [ReviewActionGuard, GetReviewStepRunUseCase]
});
