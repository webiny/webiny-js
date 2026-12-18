import { ReviewRepository } from "~/admin/review/repository/abstractions.js";
import { GetTargetReviewUseCase as UseCaseAbstraction } from "./abstractions.js";

class GetTargetReviewUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ReviewRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.getTargetReview(params);
    }
}

export const GetTargetReviewUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetTargetReviewUseCaseImpl,
    dependencies: [ReviewRepository]
});
