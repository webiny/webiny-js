import { PublishEntryUseCase as UseCaseAbstraction } from "./abstractions.js";
import { PublishEntryRepository } from "./abstractions.js";

class PublishEntryUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: PublishEntryRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const PublishEntryUseCase = UseCaseAbstraction.createImplementation({
    implementation: PublishEntryUseCaseImpl,
    dependencies: [PublishEntryRepository]
});
