import { ReviewRepository } from "~/admin/review/repository/abstractions.js";
import { ListBlockingReviewsUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListBlockingReviewsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ReviewRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.listBlockingReviews(params);
    }
}

export const ListBlockingReviewsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListBlockingReviewsUseCaseImpl,
    dependencies: [ReviewRepository]
});
