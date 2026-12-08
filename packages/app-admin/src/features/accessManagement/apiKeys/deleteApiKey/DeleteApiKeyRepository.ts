import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ApiKeysListCache } from "../listApiKeys/abstractions.js";
import { DeleteApiKeyRepository as RepositoryAbstraction } from "./abstractions.js";
import { DeleteApiKeyGateway } from "./abstractions.js";

class DeleteApiKeyRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: DeleteApiKeyGateway.Interface,
        private cache: ApiKeysListCache.Interface
    ) {}

    async execute(id: string): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(id);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.removeItems(item => item.id === id);
        return Result.ok();
    }
}

export const DeleteApiKeyRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteApiKeyRepositoryImpl,
    dependencies: [DeleteApiKeyGateway, ApiKeysListCache]
});
