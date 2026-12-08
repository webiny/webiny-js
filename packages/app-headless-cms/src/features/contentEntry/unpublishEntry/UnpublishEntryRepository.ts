import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { CmsContentEntry } from "~/types.js";
import { EntryNotFoundError } from "~/domain/contentEntry/errors.js";
import { ContentEntriesCacheProvider } from "~/features/contentEntry/abstractions.js";
import { UnpublishEntryRepository as RepositoryAbstraction } from "./abstractions.js";
import { UnpublishEntryGateway } from "./abstractions.js";

class UnpublishEntryRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cacheProvider: ContentEntriesCacheProvider.Interface,
        private gateway: UnpublishEntryGateway.Interface
    ) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        let entry: CmsContentEntry | null;
        try {
            entry = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!entry) {
            return Result.fail(new EntryNotFoundError(params.revisionId));
        }

        const cache = this.cacheProvider.get(params.model.modelId);
        cache.addItems([entry]);

        return Result.ok(entry);
    }
}

export const UnpublishEntryRepository = RepositoryAbstraction.createImplementation({
    implementation: UnpublishEntryRepositoryImpl,
    dependencies: [ContentEntriesCacheProvider, UnpublishEntryGateway]
});
