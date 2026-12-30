import { SearchEntriesRepository } from "./abstractions/index.js";
import { SearchEntriesUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class SearchEntriesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: SearchEntriesRepository.Interface) {}

    async execute(modelId: string, query: string): UseCaseAbstraction.Return {
        return this.repository.execute(modelId, query);
    }
}

export const SearchEntriesUseCase = UseCaseAbstraction.createImplementation({
    implementation: SearchEntriesUseCaseImpl,
    dependencies: [SearchEntriesRepository]
});
