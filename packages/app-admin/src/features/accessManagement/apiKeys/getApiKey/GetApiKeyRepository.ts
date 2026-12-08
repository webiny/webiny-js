import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ApiKeyNotFoundError } from "~/domain/apiKey/errors.js";
import type { ApiKey } from "../../types.js";
import { GetApiKeyRepository as RepositoryAbstraction } from "./abstractions.js";
import { GetApiKeyGateway } from "./abstractions.js";

class GetApiKeyRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: GetApiKeyGateway.Interface) {}

    async execute(id: string): RepositoryAbstraction.Return {
        let apiKey: ApiKey | null;
        try {
            apiKey = await this.gateway.execute(id);
        } catch (error) {
            return Result.fail(DomainError.from(error));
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
