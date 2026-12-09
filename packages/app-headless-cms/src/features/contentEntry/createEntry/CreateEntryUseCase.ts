import { CreateEntryUseCase as UseCaseAbstraction, CreateEntryRepository } from "./abstractions.js";

class CreateEntryUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: CreateEntryRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const CreateEntryUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateEntryUseCaseImpl,
    dependencies: [CreateEntryRepository]
});
