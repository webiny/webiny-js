import { OptionalText } from "~/api/domain/OptionalText.js";
import { SearchNavigationPagesRepository } from "./abstractions/index.js";
import { SearchNavigationPagesUseCase as UseCaseAbstraction } from "./abstractions/index.js";

/** The picker shows the first matches only. */
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

class SearchNavigationPagesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: SearchNavigationPagesRepository.Interface) {}

    async execute(input: UseCaseAbstraction.Input): UseCaseAbstraction.Return {
        const search = OptionalText.from(input.search);
        const language = OptionalText.from(input.language);
        const requested = input.limit ?? DEFAULT_LIMIT;
        const atLeastOne = Math.max(requested, 1);
        const limit = Math.min(atLeastOne, MAX_LIMIT);

        return this.repository.execute({
            search: search.value,
            language: language.value,
            limit
        });
    }
}

export const SearchNavigationPagesUseCase = UseCaseAbstraction.createImplementation({
    implementation: SearchNavigationPagesUseCaseImpl,
    dependencies: [SearchNavigationPagesRepository]
});
