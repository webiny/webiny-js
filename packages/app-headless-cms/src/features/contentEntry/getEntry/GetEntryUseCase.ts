import { GetEntryUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetEntryRepository } from "./abstractions.js";

class GetEntryUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: GetEntryRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const GetEntryUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetEntryUseCaseImpl,
    dependencies: [GetEntryRepository]
});
