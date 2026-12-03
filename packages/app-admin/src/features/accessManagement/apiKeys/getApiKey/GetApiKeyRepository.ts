import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ApiKeyNotFoundError } from "~/domain/apiKey/errors.js";
import type { ApiKey } from "../../types.js";
import { GetApiKeyRepository as RepositoryAbstraction, GetApiKeyGateway } from "./abstractions.js";

class GetApiKeyRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: GetApiKeyGateway.Interface) {}

    async execute(id: string): RepositoryAbstraction.Return {
        let apiKey: ApiKey | null;
        try {
            apiKey = await this.gateway.execute(id);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        if (!apiKey) {
            return Result.fail(new ApiKeyNotFoundError());
        }

        return Result.ok(apiKey);
    }
}

export const GetApiKeyRepository = RepositoryAbstraction.createImplementation({
    implementation: GetApiKeyRepositoryImpl,
    dependencies: [GetApiKeyGateway]
});
