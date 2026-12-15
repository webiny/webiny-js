import { ReviewViewerPolicy } from "~/api/domain/review/ReviewViewerPolicy.js";
import { Result } from "@webiny/feature/api";
import { ReassignReviewStepUseCase } from "~/api/features/review/ReassignReviewStep/index.js";
import { WorkflowsNotAuthorizedError } from "~/api/domain/permissions/errors.js";
import { ReviewActionGuard } from "../ReviewActionGuard/index.js";
import { AuthorizedReassignReviewStepUseCase as UseCase } from "./abstractions.js";

const ACTION = "reassign this step";

class AuthorizedReassignReviewStepUseCaseImpl implements UseCase.Interface {
    public constructor(
        private guard: ReviewActionGuard.Interface,
        private reassignStep: ReassignReviewStepUseCase.Interface
    ) {}

    public async execute(input: UseCase.Input): UseCase.Return {
        const authorized = await this.guard.authorize({
            reviewId: input.reviewId,
            action: ACTION
        });
        if (authorized.isFail()) {
            return Result.fail(authorized.error);
        }

        const { viewer } = authorized.value;
        // Permission only: whether the step can be reassigned is the engine's (1b R41).
        if (!ReviewViewerPolicy.for(viewer).canReassign()) {
            return Result.fail(new WorkflowsNotAuthorizedError({ action: ACTION }));
        }

        return this.reassignStep.execute({
            reviewId: input.reviewId,
            stepId: input.stepId,
            userId: input.userId,
            actor: viewer.actor
        });
    }
}

export const AuthorizedReassignReviewStepUseCase = UseCase.createImplementation({
    implementation: AuthorizedReassignReviewStepUseCaseImpl,
    dependencies: [ReviewActionGuard, ReassignReviewStepUseCase]
});
