import { ReviewRepository } from "~/admin/review/repository/abstractions.js";
import { RequestReviewUseCase as UseCaseAbstraction } from "./abstractions.js";

class RequestReviewUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ReviewRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.requestReview(params);
    }
}

export const RequestReviewUseCase = UseCaseAbstraction.createImplementation({
    implementation: RequestReviewUseCaseImpl,
    dependencies: [ReviewRepository]
});
