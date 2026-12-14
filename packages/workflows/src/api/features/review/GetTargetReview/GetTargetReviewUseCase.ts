import { Result } from "@webiny/feature/api";
import { ReviewRepository } from "~/api/domain/review/abstractions/ReviewRepository.js";
import { StuckStepService } from "~/api/features/stepRun/StuckStepService/index.js";
import { GetTargetReviewUseCase as GetTargetReviewUseCaseAbstraction } from "./abstractions.js";

class GetTargetReviewUseCaseImpl implements GetTargetReviewUseCaseAbstraction.Interface {
    constructor(
        private repository: ReviewRepository.Interface,
        private stuckSteps: StuckStepService.Interface
    ) {}

    async execute(
        input: GetTargetReviewUseCaseAbstraction.Input
    ): GetTargetReviewUseCaseAbstraction.Return {
        const loaded = await this.repository.getActiveByTarget({
            model: input.model,
            targetRevisionId: input.targetRevisionId
        });
        if (loaded.isFail()) {
            return Result.fail(loaded.error);
        }
        if (!loaded.value) {
            return Result.ok(null);
        }
        // A step whose task ended without a result is failed on the way out (R152).
        return Result.ok(await this.stuckSteps.check(loaded.value));
    }
}

export const GetTargetReviewUseCase = GetTargetReviewUseCaseAbstraction.createImplementation({
    implementation: GetTargetReviewUseCaseImpl,
    dependencies: [ReviewRepository, StuckStepService]
});
