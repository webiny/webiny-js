import { ReviewRepository } from "~/admin/review/repository/abstractions.js";
import { ListReviewsAcrossAppsUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListReviewsAcrossAppsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ReviewRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.listReviewsAcrossApps(params);
    }
}

export const ListReviewsAcrossAppsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListReviewsAcrossAppsUseCaseImpl,
    dependencies: [ReviewRepository]
});
