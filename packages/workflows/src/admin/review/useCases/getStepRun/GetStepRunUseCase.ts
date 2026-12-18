import { ReviewRepository } from "~/admin/review/repository/abstractions.js";
import { GetStepRunUseCase as UseCaseAbstraction } from "./abstractions.js";

class GetStepRunUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ReviewRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.getStepRun(params);
    }
}

export const GetStepRunUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetStepRunUseCaseImpl,
    dependencies: [ReviewRepository]
});
