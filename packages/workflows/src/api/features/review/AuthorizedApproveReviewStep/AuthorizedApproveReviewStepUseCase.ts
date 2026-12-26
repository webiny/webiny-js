import { Result } from "@webiny/feature/api";
import { ApproveReviewStepUseCase } from "~/api/features/review/ApproveReviewStep/index.js";
import { ReviewActionGuard } from "../ReviewActionGuard/index.js";
import { AuthorizedApproveReviewStepUseCase as UseCase } from "./abstractions.js";

class AuthorizedApproveReviewStepUseCaseImpl implements UseCase.Interface {
    public constructor(
        private guard: ReviewActionGuard.Interface,
        private engine: ApproveReviewStepUseCase.Interface
    ) {}

    public async execute(input: UseCase.Input): UseCase.Return {
        const authorized = await this.guard.authorize({
            reviewId: input.reviewId,
            action: "approve this step"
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

export const AuthorizedApproveReviewStepUseCase = UseCase.createImplementation({
    implementation: AuthorizedApproveReviewStepUseCaseImpl,
    dependencies: [ReviewActionGuard, ApproveReviewStepUseCase]
});
