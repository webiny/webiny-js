import { Result } from "@webiny/feature/api";
import { TakeOverReviewStepUseCase } from "~/api/features/review/TakeOverReviewStep/index.js";
import { ReviewActionGuard } from "../ReviewActionGuard/index.js";
import { AuthorizedTakeOverReviewStepUseCase as UseCase } from "./abstractions.js";

class AuthorizedTakeOverReviewStepUseCaseImpl implements UseCase.Interface {
    public constructor(
        private guard: ReviewActionGuard.Interface,
        private engine: TakeOverReviewStepUseCase.Interface
    ) {}

    public async execute(input: UseCase.Input): UseCase.Return {
        const authorized = await this.guard.authorize({
            reviewId: input.reviewId,
            action: "take over this step"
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
            notifyPreviousOwner: input.notifyPreviousOwner ?? true
        });
    }
}

export const AuthorizedTakeOverReviewStepUseCase = UseCase.createImplementation({
    implementation: AuthorizedTakeOverReviewStepUseCaseImpl,
    dependencies: [ReviewActionGuard, TakeOverReviewStepUseCase]
});
