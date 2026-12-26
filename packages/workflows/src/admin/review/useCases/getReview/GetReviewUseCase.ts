import { ReviewRepository } from "~/admin/review/repository/abstractions.js";
import { GetReviewUseCase as UseCaseAbstraction } from "./abstractions.js";

class GetReviewUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ReviewRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.getReview(params);
    }
}

export const GetReviewUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetReviewUseCaseImpl,
    dependencies: [ReviewRepository]
});
