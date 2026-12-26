import { ReviewRepository } from "~/admin/review/repository/abstractions.js";
import { ListReviewsUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListReviewsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ReviewRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.listReviews(params);
    }
}

export const ListReviewsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListReviewsUseCaseImpl,
    dependencies: [ReviewRepository]
});
