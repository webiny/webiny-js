import { ReviewRepository } from "~/admin/review/repository/abstractions.js";
import { StartReviewStepUseCase as UseCaseAbstraction } from "./abstractions.js";

class StartReviewStepUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ReviewRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.startStep(params);
    }
}

export const StartReviewStepUseCase = UseCaseAbstraction.createImplementation({
    implementation: StartReviewStepUseCaseImpl,
    dependencies: [ReviewRepository]
});
