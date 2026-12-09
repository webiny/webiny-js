import { SearchPagesRepository, SearchPagesUseCase as UseCaseAbstraction } from "./abstractions.js";

class SearchPagesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: SearchPagesRepository.Interface) {}

    async execute(search: string): UseCaseAbstraction.Return {
        return this.repository.execute(search);
    }
}

export const SearchPagesUseCase = UseCaseAbstraction.createImplementation({
    implementation: SearchPagesUseCaseImpl,
    dependencies: [SearchPagesRepository]
});
