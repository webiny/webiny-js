import { SettleActivitySummaryRepository } from "./abstractions.js";
import { SettleActivitySummaryUseCase as UseCaseAbstraction } from "./abstractions.js";

class SettleActivitySummaryUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: SettleActivitySummaryRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params) {
        return this.repository.execute(params);
    }
}

export const SettleActivitySummaryUseCase = UseCaseAbstraction.createImplementation({
    implementation: SettleActivitySummaryUseCaseImpl,
    dependencies: [SettleActivitySummaryRepository]
});
