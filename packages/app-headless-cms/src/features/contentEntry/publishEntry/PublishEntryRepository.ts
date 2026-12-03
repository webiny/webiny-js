import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsContentEntry } from "~/types.js";
import { EntryNotFoundError } from "~/domain/contentEntry/errors.js";
import { ContentEntriesCacheProvider } from "~/features/contentEntry/abstractions.js";
import {
    PublishEntryRepository as RepositoryAbstraction,
    PublishEntryGateway
} from "./abstractions.js";

class PublishEntryRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cacheProvider: ContentEntriesCacheProvider.Interface,
        private gateway: PublishEntryGateway.Interface
    ) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        let entry: CmsContentEntry | null;
        try {
            entry = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        if (!entry) {
            return Result.fail(new EntryNotFoundError(params.revisionId));
        }

        const cache = this.cacheProvider.get(params.model.modelId);
        cache.addItems([entry]);

        return Result.ok(entry);
    }
}

export const PublishEntryRepository = RepositoryAbstraction.createImplementation({
    implementation: PublishEntryRepositoryImpl,
    dependencies: [ContentEntriesCacheProvider, PublishEntryGateway]
});
