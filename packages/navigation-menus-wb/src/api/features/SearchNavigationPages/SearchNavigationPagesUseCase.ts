import { SearchNavigationPagesRepository } from "./abstractions.js";
import { SearchNavigationPagesUseCase as UseCaseAbstraction } from "./abstractions.js";

/** The picker shows the first matches only. */
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

class SearchNavigationPagesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: SearchNavigationPagesRepository.Interface) {}

    async execute(input: UseCaseAbstraction.Input): UseCaseAbstraction.Return {
        const search = input.search?.trim() ?? "";
        const language = input.language?.trim() ?? "";
        const requested = input.limit ?? DEFAULT_LIMIT;
        const atLeastOne = Math.max(requested, 1);
        const limit = Math.min(atLeastOne, MAX_LIMIT);

        return this.repository.execute({
            search: search === "" ? null : search,
            language: language === "" ? null : language,
            limit
        });
    }
}

export const SearchNavigationPagesUseCase = UseCaseAbstraction.createImplementation({
    implementation: SearchNavigationPagesUseCaseImpl,
    dependencies: [SearchNavigationPagesRepository]
});
