import { Result } from "@webiny/feature/api";
import { RejectReviewStepUseCase } from "~/api/features/review/RejectReviewStep/index.js";
import { ReviewActionGuard } from "../ReviewActionGuard/index.js";
import { AuthorizedRejectReviewStepUseCase as UseCase } from "./abstractions.js";

class AuthorizedRejectReviewStepUseCaseImpl implements UseCase.Interface {
    public constructor(
        private guard: ReviewActionGuard.Interface,
        private engine: RejectReviewStepUseCase.Interface
    ) {}

    public async execute(input: UseCase.Input): UseCase.Return {
        const authorized = await this.guard.authorize({
            reviewId: input.reviewId,
            action: "reject this step"
        });
        if (authorized.isFail()) {
            return Result.fail(authorized.error);
        }

        const { viewer } = authorized.value;
        return this.engine.execute({
            reviewId: input.reviewId,
            stepId: input.stepId,
            actor: viewer.actor,
            actorTeamIds: viewer.teamIds,
            comment: input.comment ?? null
        });
    }
}

export const AuthorizedRejectReviewStepUseCase = UseCase.createImplementation({
    implementation: AuthorizedRejectReviewStepUseCaseImpl,
    dependencies: [ReviewActionGuard, RejectReviewStepUseCase]
});
