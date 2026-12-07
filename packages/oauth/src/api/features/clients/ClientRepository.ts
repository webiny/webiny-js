import { Result } from "@webiny/feature/api";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { CLIENT_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthUnknownClientError } from "~/api/domain/errors.js";
import { OAuthClient } from "~/api/domain/OAuthClient.js";
import type { StoredOAuthClientDto } from "~/api/domain/types.js";
import { createRecord } from "~/api/features/shared/cmsEntries.js";
import { getRecord } from "~/api/features/shared/cmsEntries.js";
import { loadModel } from "~/api/features/shared/cmsEntries.js";
import { updateRecord } from "~/api/features/shared/cmsEntries.js";
import { ClientRepository as RepositoryAbstraction } from "./abstractions.js";

type Values = Omit<StoredOAuthClientDto, "id">;

class ClientRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private getModel: GetModelUseCase.Interface,
        private getEntryById: GetEntryByIdUseCase.Interface,
        private createEntry: CreateEntryUseCase.Interface,
        private updateEntry: UpdateEntryUseCase.Interface
    ) {}

    async create(client: OAuthClient) {
        const model = await loadModel(this.getModel, CLIENT_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const { id: _id, ...values } = client.toDto();
        // Until a user approves it, storage deletes the client when its registration lapses.
        return createRecord<Values>(this.createEntry, model.value, {
            id: client.id,
            values,
            expiresAt: client.expiresAt
        });
    }

    async get(id: string): Promise<Result<OAuthClient, RepositoryAbstraction.GetError>> {
        const model = await loadModel(this.getModel, CLIENT_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const result = await getRecord<Values>(this.getEntryById, model.value, id);
        if (result.isFail()) {
            return Result.fail(result.error);
        }
        if (!result.value) {
            return Result.fail(new OAuthUnknownClientError(id));
        }
        const client = OAuthClient.fromStored({ ...result.value.values, id: result.value.id });
        // Storage may not have deleted a lapsed client yet.
        if (client.hasExpired(Date.now())) {
            return Result.fail(new OAuthUnknownClientError(id));
        }
        return Result.ok(client);
    }

    async approve(client: OAuthClient) {
        if (!client.awaitsApproval()) {
            return Result.ok();
        }

        const model = await loadModel(this.getModel, CLIENT_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const { expiresAt } = client.approved();
        return updateRecord<Values>(
            this.updateEntry,
            model.value,
            client.id,
            { expiresAt },
            expiresAt
        );
    }
}

export const ClientRepository = RepositoryAbstraction.createImplementation({
    implementation: ClientRepositoryImpl,
    dependencies: [GetModelUseCase, GetEntryByIdUseCase, CreateEntryUseCase, UpdateEntryUseCase]
});
