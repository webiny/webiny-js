import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { ApiKey } from "../../types.js";
import { ApiKeysListCache } from "../listApiKeys/abstractions.js";
import {
    CreateApiKeyRepository as RepositoryAbstraction,
    CreateApiKeyGateway,
    type ICreateApiKeyData
} from "./abstractions.js";

class CreateApiKeyRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: CreateApiKeyGateway.Interface,
        private cache: ApiKeysListCache.Interface
    ) {}

    async execute(data: ICreateApiKeyData): RepositoryAbstraction.Return {
        let apiKey: ApiKey;
        try {
            apiKey = await this.gateway.execute(data);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        this.cache.addItems([apiKey]);
        return Result.ok(apiKey);
    }
}

export const CreateApiKeyRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateApiKeyRepositoryImpl,
    dependencies: [CreateApiKeyGateway, ApiKeysListCache]
});
