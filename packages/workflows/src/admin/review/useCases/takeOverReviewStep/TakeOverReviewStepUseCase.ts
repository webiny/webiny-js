import { ReviewRepository } from "~/admin/review/repository/abstractions.js";
import { TakeOverReviewStepUseCase as UseCaseAbstraction } from "./abstractions.js";

class TakeOverReviewStepUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ReviewRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.takeOverStep(params);
    }
}

export const TakeOverReviewStepUseCase = UseCaseAbstraction.createImplementation({
    implementation: TakeOverReviewStepUseCaseImpl,
    dependencies: [ReviewRepository]
});
