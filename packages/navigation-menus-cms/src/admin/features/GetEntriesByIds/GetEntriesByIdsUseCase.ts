import { GetEntriesByIdsRepository } from "./abstractions.js";
import { GetEntriesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";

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
