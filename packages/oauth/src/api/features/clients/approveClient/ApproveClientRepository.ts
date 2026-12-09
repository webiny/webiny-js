import { Result } from "@webiny/feature/api";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { CLIENT_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { OAuthClient } from "~/api/domain/OAuthClient.js";
import { ClientModelProvider } from "../shared/abstractions.js";
import { ApproveClientRepository as RepositoryAbstraction } from "./abstractions.js";

class ApproveClientRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private updateEntry: UpdateEntryUseCase.Interface,
        private modelProvider: ClientModelProvider.Interface
    ) {}

    async execute(client: OAuthClient): Promise<Result<void, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        // The entry's own `expiresAt` changes with the value, so storage stops deleting it.
        const { expiresAt } = client.approved();
        const result = await this.updateEntry.execute(model.value, `${client.id}#0001`, {
            values: { expiresAt },
            expiresAt: expiresAt === null ? null : new Date(expiresAt)
        });
        if (result.isFail()) {
            return Result.fail(OAuthPersistenceError.from(CLIENT_MODEL_ID, result.error));
        }
        return Result.ok();
    }
}

export const ApproveClientRepository = RepositoryAbstraction.createImplementation({
    implementation: ApproveClientRepositoryImpl,
    dependencies: [UpdateEntryUseCase, ClientModelProvider]
});
