import { UnpublishEntryUseCase as UseCaseAbstraction } from "./abstractions.js";
import { UnpublishEntryRepository } from "./abstractions.js";

class UnpublishEntryUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: UnpublishEntryRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const UnpublishEntryUseCase = UseCaseAbstraction.createImplementation({
    implementation: UnpublishEntryUseCaseImpl,
    dependencies: [UnpublishEntryRepository]
});
