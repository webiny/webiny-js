import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ApiKeysListCache } from "../listApiKeys/abstractions.js";
import {
    DeleteApiKeyRepository as RepositoryAbstraction,
    DeleteApiKeyGateway
} from "./abstractions.js";

class DeleteApiKeyRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: DeleteApiKeyGateway.Interface,
        private cache: ApiKeysListCache.Interface
    ) {}

    async execute(id: string): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(id);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        this.cache.removeItems(item => item.id === id);
        return Result.ok();
    }
}

export const DeleteApiKeyRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteApiKeyRepositoryImpl,
    dependencies: [DeleteApiKeyGateway, ApiKeysListCache]
});
