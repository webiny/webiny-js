import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ContentEntriesCacheProvider } from "~/features/contentEntry/abstractions.js";
import { MoveEntryRepository as RepositoryAbstraction, MoveEntryGateway } from "./abstractions.js";

class MoveEntryRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cacheProvider: ContentEntriesCacheProvider.Interface,
        private gateway: MoveEntryGateway.Interface
    ) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        const cache = this.cacheProvider.get(params.model.modelId);
        cache.removeItems(item => item.id === params.id);

        return Result.ok();
    }
}

export const MoveEntryRepository = RepositoryAbstraction.createImplementation({
    implementation: MoveEntryRepositoryImpl,
    dependencies: [ContentEntriesCacheProvider, MoveEntryGateway]
});
