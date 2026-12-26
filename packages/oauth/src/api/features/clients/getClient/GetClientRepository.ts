import { Result } from "@webiny/feature/api";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { CLIENT_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import { OAuthUnknownClientError } from "~/api/domain/errors.js";
import type { OAuthClient } from "~/api/domain/OAuthClient.js";
import { ClientModelProvider } from "../shared/abstractions.js";
import { ClientEntryMapper } from "../shared/ClientEntryMapper.js";
import { GetClientRepository as RepositoryAbstraction } from "./abstractions.js";

class GetClientRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private getEntryById: GetEntryByIdUseCase.Interface,
        private modelProvider: ClientModelProvider.Interface
    ) {}

    async execute(id: string): Promise<Result<OAuthClient, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        // Every OAuth record has one revision.
        const result = await this.getEntryById.execute(model.value, `${id}#0001`);
        if (result.isFail()) {
            if (result.error.code === "Cms/Entry/NotFound") {
                return Result.fail(new OAuthUnknownClientError(id));
            }
            return Result.fail(OAuthPersistenceError.from(CLIENT_MODEL_ID, result.error));
        }

        // Storage may not have deleted a lapsed client yet.
        const client = ClientEntryMapper.toClient(result.value);
        if (client.hasExpired(Date.now())) {
            return Result.fail(new OAuthUnknownClientError(id));
        }
        return Result.ok(client);
    }
}

export const GetClientRepository = RepositoryAbstraction.createImplementation({
    implementation: GetClientRepositoryImpl,
    dependencies: [GetEntryByIdUseCase, ClientModelProvider]
});
