import { ReviewRepository } from "~/admin/review/repository/abstractions.js";
import { ListStepCandidatesUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListStepCandidatesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ReviewRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.listStepCandidates(params);
    }
}

export const ListStepCandidatesUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListStepCandidatesUseCaseImpl,
    dependencies: [ReviewRepository]
});
