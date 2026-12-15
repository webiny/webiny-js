import { ReviewViewerPolicy } from "~/api/domain/review/ReviewViewerPolicy.js";
import { Result } from "@webiny/feature/api";
import { RestartReviewStepUseCase } from "~/api/features/review/RestartReviewStep/index.js";
import { WorkflowsNotAuthorizedError } from "~/api/domain/permissions/errors.js";
import { ReviewActionGuard } from "../ReviewActionGuard/index.js";
import { AuthorizedRestartReviewStepUseCase as UseCase } from "./abstractions.js";

const ACTION = "restart a review step";

class AuthorizedRestartReviewStepUseCaseImpl implements UseCase.Interface {
    public constructor(
        private guard: ReviewActionGuard.Interface,
        private restartStep: RestartReviewStepUseCase.Interface
    ) {}

    public async execute(input: UseCase.Input): UseCase.Return {
        const authorized = await this.guard.authorize({
            reviewId: input.reviewId,
            action: ACTION
        });
        if (authorized.isFail()) {
            return Result.fail(authorized.error);
        }

        const { review, viewer } = authorized.value;
        // Permission only: whether the step can be restarted is the engine's (1b R41).
        if (!ReviewViewerPolicy.for(viewer).canRestart(review)) {
            return Result.fail(new WorkflowsNotAuthorizedError({ action: ACTION }));
        }

        return this.restartStep.execute({
            reviewId: input.reviewId,
            stepId: input.stepId,
            actor: viewer.actor
        });
    }
}

export const AuthorizedRestartReviewStepUseCase = UseCase.createImplementation({
    implementation: AuthorizedRestartReviewStepUseCaseImpl,
    dependencies: [ReviewActionGuard, RestartReviewStepUseCase]
});
