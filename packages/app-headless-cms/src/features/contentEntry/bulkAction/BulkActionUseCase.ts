import { BulkActionUseCase as UseCaseAbstraction } from "./abstractions.js";
import { BulkActionRepository } from "./abstractions.js";

class BulkActionUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: BulkActionRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const BulkActionUseCase = UseCaseAbstraction.createImplementation({
    implementation: BulkActionUseCaseImpl,
    dependencies: [BulkActionRepository]
});
