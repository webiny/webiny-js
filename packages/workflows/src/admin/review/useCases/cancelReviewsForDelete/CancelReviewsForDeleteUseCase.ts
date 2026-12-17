import { ReviewRepository } from "~/admin/review/repository/abstractions.js";
import { CancelReviewsForDeleteUseCase as UseCaseAbstraction } from "./abstractions.js";

class CancelReviewsForDeleteUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ReviewRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.cancelForDelete(params);
    }
}

export const CancelReviewsForDeleteUseCase = UseCaseAbstraction.createImplementation({
    implementation: CancelReviewsForDeleteUseCaseImpl,
    dependencies: [ReviewRepository]
});
