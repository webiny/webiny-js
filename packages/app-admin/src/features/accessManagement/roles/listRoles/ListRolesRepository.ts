import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    ListRolesRepository as RepositoryAbstraction,
    ListRolesGateway,
    RolesListCache,
    type IListRolesGatewayResult
} from "./abstractions.js";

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
            return Result.fail(GatewayError.from(error));
        }

        this.cache.setItems(result.data);
        return Result.ok(result);
    }
}

export const ListRolesRepository = RepositoryAbstraction.createImplementation({
    implementation: ListRolesRepositoryImpl,
    dependencies: [ListRolesGateway, RolesListCache]
});
