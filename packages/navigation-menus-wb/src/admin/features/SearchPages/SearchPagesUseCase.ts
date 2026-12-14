import { SearchPagesRepository } from "./abstractions.js";
import { SearchPagesUseCase as UseCaseAbstraction } from "./abstractions.js";

class SearchPagesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: SearchPagesRepository.Interface) {}

    async execute(search: string, language: string | null): UseCaseAbstraction.Return {
        return this.repository.execute(search, language);
    }
}

export const SearchPagesUseCase = UseCaseAbstraction.createImplementation({
    implementation: SearchPagesUseCaseImpl,
    dependencies: [SearchPagesRepository]
});
