import { ExtendActivitySummaryValuesRepository } from "./abstractions.js";
import { ExtendActivitySummaryValuesUseCase as UseCaseAbstraction } from "./abstractions.js";

class ExtendActivitySummaryValuesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: ExtendActivitySummaryValuesRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params) {
        return this.repository.execute(params);
    }
}

export const ExtendActivitySummaryValuesUseCase = UseCaseAbstraction.createImplementation({
    implementation: ExtendActivitySummaryValuesUseCaseImpl,
    dependencies: [ExtendActivitySummaryValuesRepository]
});
