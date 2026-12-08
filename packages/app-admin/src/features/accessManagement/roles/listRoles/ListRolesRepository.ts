import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ListRolesRepository as RepositoryAbstraction } from "./abstractions.js";
import { ListRolesGateway } from "./abstractions.js";
import { RolesListCache } from "./abstractions.js";
import { type IListRolesGatewayResult } from "./abstractions.js";

class ListRolesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: ListRolesGateway.Interface,
        private cache: RolesListCache.Interface
    ) {}

    async execute(): RepositoryAbstraction.Return {
        let result: IListRolesGatewayResult;
        try {
            result = await this.gateway.execute();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.setItems(result.data);
        return Result.ok(result);
    }
}

export const ListRolesRepository = RepositoryAbstraction.createImplementation({
    implementation: ListRolesRepositoryImpl,
    dependencies: [ListRolesGateway, RolesListCache]
});
