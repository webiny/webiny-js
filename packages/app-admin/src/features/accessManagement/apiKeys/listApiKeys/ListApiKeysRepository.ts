import { ListApiKeysRepository as RepositoryAbstraction } from "./abstractions.js";
import { ListApiKeysGateway } from "./abstractions.js";
import { ApiKeysListCache } from "./abstractions.js";
import { type IListApiKeysGatewayResult } from "./abstractions.js";

class ListApiKeysRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: ListApiKeysGateway.Interface,
        private cache: ApiKeysListCache.Interface
    ) {}

    async execute(): Promise<IListApiKeysGatewayResult> {
        const result = await this.gateway.execute();
        this.cache.setItems(result.data);
        return result;
    }
}

export const ListApiKeysRepository = RepositoryAbstraction.createImplementation({
    implementation: ListApiKeysRepositoryImpl,
    dependencies: [ListApiKeysGateway, ApiKeysListCache]
});
