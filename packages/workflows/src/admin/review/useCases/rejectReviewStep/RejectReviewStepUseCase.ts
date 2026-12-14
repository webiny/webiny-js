import { ReviewRepository } from "~/admin/review/repository/abstractions.js";
import { RejectReviewStepUseCase as UseCaseAbstraction } from "./abstractions.js";

class RejectReviewStepUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ReviewRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.rejectStep(params);
    }
}

export const RejectReviewStepUseCase = UseCaseAbstraction.createImplementation({
    implementation: RejectReviewStepUseCaseImpl,
    dependencies: [ReviewRepository]
});
