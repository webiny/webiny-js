import { GetEntriesByIdsRepository } from "./abstractions/index.js";
import { GetEntriesByIdsUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class GetEntriesByIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: GetEntriesByIdsRepository.Interface) {}

    async execute(modelId: string, entryIds: string[]): UseCaseAbstraction.Return {
        return this.repository.execute(modelId, entryIds);
    }
}

export const GetEntriesByIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetEntriesByIdsUseCaseImpl,
    dependencies: [GetEntriesByIdsRepository]
});
