import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import {
    ListApiKeysRepository as RepositoryAbstraction,
    ListApiKeysGateway,
    ApiKeysListCache,
    type IListApiKeysGatewayResult
} from "./abstractions.js";

class ListApiKeysRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: ListApiKeysGateway.Interface,
        private cache: ApiKeysListCache.Interface
    ) {}

    async execute(): RepositoryAbstraction.Return {
        let result: IListApiKeysGatewayResult;
        try {
            result = await this.gateway.execute();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.setItems(result.data);
        return Result.ok(result);
    }
}

export const ListApiKeysRepository = RepositoryAbstraction.createImplementation({
    implementation: ListApiKeysRepositoryImpl,
    dependencies: [ListApiKeysGateway, ApiKeysListCache]
});
