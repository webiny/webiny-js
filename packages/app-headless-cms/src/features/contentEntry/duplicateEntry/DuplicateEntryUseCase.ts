import { DuplicateEntryUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DuplicateEntryRepository } from "./abstractions.js";

class DuplicateEntryUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: DuplicateEntryRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const DuplicateEntryUseCase = UseCaseAbstraction.createImplementation({
    implementation: DuplicateEntryUseCaseImpl,
    dependencies: [DuplicateEntryRepository]
});
