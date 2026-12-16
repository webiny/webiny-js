import { ReviewRepository } from "~/admin/review/repository/abstractions.js";
import { ListReviewStepCandidatesUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListReviewStepCandidatesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ReviewRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.listReviewStepCandidates(params);
    }
}

export const ListReviewStepCandidatesUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListReviewStepCandidatesUseCaseImpl,
    dependencies: [ReviewRepository]
});
