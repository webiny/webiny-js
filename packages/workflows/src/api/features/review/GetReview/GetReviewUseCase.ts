import { Result } from "@webiny/feature/api";
import { ReviewRepository } from "~/api/domain/review/abstractions/ReviewRepository.js";
import { StuckStepService } from "~/api/features/stepRun/StuckStepService/index.js";
import { GetReviewUseCase as GetReviewUseCaseAbstraction } from "./abstractions.js";

class GetReviewUseCaseImpl implements GetReviewUseCaseAbstraction.Interface {
    constructor(
        private repository: ReviewRepository.Interface,
        private stuckSteps: StuckStepService.Interface
    ) {}

    async execute(input: GetReviewUseCaseAbstraction.Input): GetReviewUseCaseAbstraction.Return {
        const loaded = await this.repository.get(input.id);
        if (loaded.isFail()) {
            return Result.fail(loaded.error);
        }
        // A step whose task ended without a result is failed on the way out (R152).
        return Result.ok(await this.stuckSteps.check(loaded.value));
    }
}

export const GetReviewUseCase = GetReviewUseCaseAbstraction.createImplementation({
    implementation: GetReviewUseCaseImpl,
    dependencies: [ReviewRepository, StuckStepService]
});
