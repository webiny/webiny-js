import { Result } from "@webiny/feature/api";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { CLIENT_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { OAuthClient } from "~/api/domain/OAuthClient.js";
import { ClientModelProvider } from "../shared/abstractions.js";
import { ClientEntryMapper } from "../shared/ClientEntryMapper.js";
import { CreateClientRepository as RepositoryAbstraction } from "./abstractions.js";

class CreateClientRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private createEntry: CreateEntryUseCase.Interface,
        private modelProvider: ClientModelProvider.Interface
    ) {}

    async execute(client: OAuthClient): Promise<Result<void, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        // Until a user approves it, storage deletes the client when its registration lapses.
        const result = await this.createEntry.execute(model.value, {
            id: client.id,
            values: ClientEntryMapper.toValues(client),
            expiresAt: client.expiresAt === null ? undefined : new Date(client.expiresAt)
        });
        if (result.isFail()) {
            return Result.fail(OAuthPersistenceError.from(CLIENT_MODEL_ID, result.error));
        }
        return Result.ok();
    }
}

export const CreateClientRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateClientRepositoryImpl,
    dependencies: [CreateEntryUseCase, ClientModelProvider]
});
