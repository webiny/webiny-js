import { RestoreFromTrashRepository as RepositoryAbstraction } from "./abstractions.js";
import { RestoreFromTrashGateway } from "./abstractions.js";
import { ContentEntriesCacheProvider } from "~/features/contentEntry/abstractions.js";
import type { IRestoreFromTrashParams } from "./abstractions.js";

class RestoreFromTrashRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cacheProvider: ContentEntriesCacheProvider.Interface,
        private gateway: RestoreFromTrashGateway.Interface
    ) {}

    async execute(params: IRestoreFromTrashParams) {
        const entry = await this.gateway.execute(params);

        const cache = this.cacheProvider.get(params.model.modelId);
        cache.addItems([entry]);

        return entry;
    }
}

export const RestoreFromTrashRepository = RepositoryAbstraction.createImplementation({
    implementation: RestoreFromTrashRepositoryImpl,
    dependencies: [ContentEntriesCacheProvider, RestoreFromTrashGateway]
});
