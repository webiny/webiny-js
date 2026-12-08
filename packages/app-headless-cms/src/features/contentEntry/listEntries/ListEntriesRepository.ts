import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ContentEntriesCacheProvider } from "~/features/contentEntry/abstractions.js";
import { ListEntriesRepository as RepositoryAbstraction } from "./abstractions.js";
import { ListEntriesGateway } from "./abstractions.js";
import { type IListEntriesGatewayResult } from "./abstractions.js";

class ListEntriesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cacheProvider: ContentEntriesCacheProvider.Interface,
        private gateway: ListEntriesGateway.Interface
    ) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        let result: IListEntriesGatewayResult;
        try {
            result = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        const cache = this.cacheProvider.get(params.model.modelId);
        cache.addItems(result.data);

        return Result.ok(result);
    }
}

export const ListEntriesRepository = RepositoryAbstraction.createImplementation({
    implementation: ListEntriesRepositoryImpl,
    dependencies: [ContentEntriesCacheProvider, ListEntriesGateway]
});
