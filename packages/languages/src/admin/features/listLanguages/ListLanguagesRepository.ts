import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ListLanguagesRepository as RepositoryAbstraction } from "./abstractions.js";
import { ListLanguagesGateway } from "./abstractions.js";
import { LanguagesCache } from "./abstractions.js";
import { type LanguageDto } from "./abstractions.js";

class ListLanguagesRepositoryImpl implements RepositoryAbstraction.Interface {
    private pending: RepositoryAbstraction.Return | undefined;

    constructor(
        private gateway: ListLanguagesGateway.Interface,
        private cache: LanguagesCache.Interface
    ) {}

    getLanguages(): LanguageDto[] {
        return this.cache.getItems();
    }

    async execute(): RepositoryAbstraction.Return {
        if (this.cache.hasItems()) {
            return Result.ok(this.cache.getItems());
        }

        if (this.pending) {
            return this.pending;
        }

        this.pending = this.load();
        const result = await this.pending;
        if (result.isFail()) {
            // Let the next call try again.
            this.pending = undefined;
        }
        return result;
    }

    private async load(): RepositoryAbstraction.Return {
        let languages: LanguageDto[];
        try {
            languages = await this.gateway.execute();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        const sorted = languages.sort((a, b) => a.name.localeCompare(b.name));
        this.cache.addItems(sorted);
        return Result.ok(this.cache.getItems());
    }
}

export const ListLanguagesRepository = RepositoryAbstraction.createImplementation({
    implementation: ListLanguagesRepositoryImpl,
    dependencies: [ListLanguagesGateway, LanguagesCache]
});
