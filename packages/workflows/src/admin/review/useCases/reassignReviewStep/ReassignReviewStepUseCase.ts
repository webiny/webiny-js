import { ReviewRepository } from "~/admin/review/repository/abstractions.js";
import { ReassignReviewStepUseCase as UseCaseAbstraction } from "./abstractions.js";

class ReassignReviewStepUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ReviewRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.reassignStep(params);
    }
}

export const ReassignReviewStepUseCase = UseCaseAbstraction.createImplementation({
    implementation: ReassignReviewStepUseCaseImpl,
    dependencies: [ReviewRepository]
});
