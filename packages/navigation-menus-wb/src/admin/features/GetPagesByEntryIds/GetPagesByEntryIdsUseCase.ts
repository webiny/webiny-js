import { GetPagesByEntryIdsRepository } from "./abstractions/index.js";
import { GetPagesByEntryIdsUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class GetPagesByEntryIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: GetPagesByEntryIdsRepository.Interface) {}

    async execute(entryIds: string[], language: string | null): UseCaseAbstraction.Return {
        return this.repository.execute(entryIds, language);
    }
}

export const GetPagesByEntryIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetPagesByEntryIdsUseCaseImpl,
    dependencies: [GetPagesByEntryIdsRepository]
});
