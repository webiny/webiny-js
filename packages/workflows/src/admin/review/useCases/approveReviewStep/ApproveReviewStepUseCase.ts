import { ReviewRepository } from "~/admin/review/repository/abstractions.js";
import { ApproveReviewStepUseCase as UseCaseAbstraction } from "./abstractions.js";

class ApproveReviewStepUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ReviewRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.approveStep(params);
    }
}

export const ApproveReviewStepUseCase = UseCaseAbstraction.createImplementation({
    implementation: ApproveReviewStepUseCaseImpl,
    dependencies: [ReviewRepository]
});
