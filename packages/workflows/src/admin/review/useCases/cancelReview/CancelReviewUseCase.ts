import { ReviewRepository } from "~/admin/review/repository/abstractions.js";
import { CancelReviewUseCase as UseCaseAbstraction } from "./abstractions.js";

class CancelReviewUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ReviewRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.cancelReview(params);
    }
}

export const CancelReviewUseCase = UseCaseAbstraction.createImplementation({
    implementation: CancelReviewUseCaseImpl,
    dependencies: [ReviewRepository]
});
