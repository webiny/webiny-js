import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ContentEntriesCacheProvider } from "~/features/contentEntry/abstractions.js";
import { DeleteEntryRevisionRepository as RepositoryAbstraction } from "./abstractions.js";
import { DeleteEntryRevisionGateway } from "./abstractions.js";

class DeleteEntryRevisionRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cacheProvider: ContentEntriesCacheProvider.Interface,
        private gateway: DeleteEntryRevisionGateway.Interface
    ) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        const cache = this.cacheProvider.get(params.model.modelId);
        cache.removeItems(item => item.id === params.revisionId);

        return Result.ok();
    }
}

export const DeleteEntryRevisionRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteEntryRevisionRepositoryImpl,
    dependencies: [ContentEntriesCacheProvider, DeleteEntryRevisionGateway]
});
