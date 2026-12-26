import { Result } from "@webiny/feature/api";
import { StartReviewStepUseCase } from "~/api/features/review/StartReviewStep/index.js";
import { ReviewActionGuard } from "../ReviewActionGuard/index.js";
import { AuthorizedStartReviewStepUseCase as UseCase } from "./abstractions.js";

class AuthorizedStartReviewStepUseCaseImpl implements UseCase.Interface {
    public constructor(
        private guard: ReviewActionGuard.Interface,
        private engine: StartReviewStepUseCase.Interface
    ) {}

    public async execute(input: UseCase.Input): UseCase.Return {
        const authorized = await this.guard.authorize({
            reviewId: input.reviewId,
            action: "start this step"
        });
        if (authorized.isFail()) {
            return Result.fail(authorized.error);
        }

        const { viewer } = authorized.value;
        return this.engine.execute({
            reviewId: input.reviewId,
            stepId: input.stepId,
            actor: viewer.actor,
            actorTeamIds: viewer.teamIds
        });
    }
}

export const AuthorizedStartReviewStepUseCase = UseCase.createImplementation({
    implementation: AuthorizedStartReviewStepUseCaseImpl,
    dependencies: [ReviewActionGuard, StartReviewStepUseCase]
});
