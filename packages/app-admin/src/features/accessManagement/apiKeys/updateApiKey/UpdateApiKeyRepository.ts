import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { ApiKey } from "../../types.js";
import { ApiKeysListCache } from "../listApiKeys/abstractions.js";
import { UpdateApiKeyRepository as RepositoryAbstraction } from "./abstractions.js";
import { UpdateApiKeyGateway } from "./abstractions.js";
import { type IUpdateApiKeyData } from "./abstractions.js";

class UpdateApiKeyRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: UpdateApiKeyGateway.Interface,
        private cache: ApiKeysListCache.Interface
    ) {}

    async execute(id: string, data: IUpdateApiKeyData): RepositoryAbstraction.Return {
        let apiKey: ApiKey;
        try {
            apiKey = await this.gateway.execute(id, data);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.updateItems(item => (item.id === apiKey.id ? apiKey : item));
        return Result.ok(apiKey);
    }
}

export const UpdateApiKeyRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateApiKeyRepositoryImpl,
    dependencies: [UpdateApiKeyGateway, ApiKeysListCache]
});
