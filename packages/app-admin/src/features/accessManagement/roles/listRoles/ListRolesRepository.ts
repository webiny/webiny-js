import { ListRolesRepository as RepositoryAbstraction } from "./abstractions.js";
import { ListRolesGateway } from "./abstractions.js";
import { RolesListCache } from "./abstractions.js";
import { type IListRolesGatewayResult } from "./abstractions.js";

class ListRolesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: ListRolesGateway.Interface,
        private cache: RolesListCache.Interface
    ) {}

    async execute(): Promise<IListRolesGatewayResult> {
        const result = await this.gateway.execute();
        this.cache.setItems(result.data);
        return result;
    }
}

export const ListRolesRepository = RepositoryAbstraction.createImplementation({
    implementation: ListRolesRepositoryImpl,
    dependencies: [ListRolesGateway, RolesListCache]
});
