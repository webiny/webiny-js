import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { CmsContentEntry } from "~/types.js";
import { EntryNotFoundError } from "~/domain/contentEntry/errors.js";
import { ContentEntriesCacheProvider } from "~/features/contentEntry/abstractions.js";
import { UpdateRevisionDescriptionRepository as RepositoryAbstraction } from "./abstractions.js";
import { UpdateRevisionDescriptionGateway } from "./abstractions.js";

class UpdateRevisionDescriptionRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cacheProvider: ContentEntriesCacheProvider.Interface,
        private gateway: UpdateRevisionDescriptionGateway.Interface
    ) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        let entry: CmsContentEntry | null;
        try {
            entry = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!entry) {
            return Result.fail(new EntryNotFoundError(params.id));
        }

        const cache = this.cacheProvider.get(params.model.modelId);
        cache.addItems([entry]);

        return Result.ok(entry);
    }
}

export const UpdateRevisionDescriptionRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateRevisionDescriptionRepositoryImpl,
    dependencies: [ContentEntriesCacheProvider, UpdateRevisionDescriptionGateway]
});
