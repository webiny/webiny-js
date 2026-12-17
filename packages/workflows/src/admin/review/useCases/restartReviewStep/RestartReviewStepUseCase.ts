import { ReviewRepository } from "~/admin/review/repository/abstractions.js";
import { RestartReviewStepUseCase as UseCaseAbstraction } from "./abstractions.js";

class RestartReviewStepUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ReviewRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.restartStep(params);
    }
}

export const RestartReviewStepUseCase = UseCaseAbstraction.createImplementation({
    implementation: RestartReviewStepUseCaseImpl,
    dependencies: [ReviewRepository]
});
