import { Result } from "@webiny/feature/api";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { DeleteMultipleEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteMultipleEntries/index.js";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { REFRESH_TOKEN_MODEL_ID } from "~/api/domain/constants.js";
import { Expiry } from "~/api/domain/Expiry.js";
import type { RefreshToken } from "~/api/domain/types.js";
import { createRecord, deleteRecords, getRecord } from "~/api/features/shared/cmsEntries.js";
import { listRecords, loadModel, updateRecord } from "~/api/features/shared/cmsEntries.js";
import { RefreshTokenRepository as RepositoryAbstraction } from "./abstractions.js";

type Values = Omit<RefreshToken, "tokenHash">;

// A grant rotates its token at most once per access token lifetime, so it never gets near this.
const LIST_LIMIT = 10000;

const toValues = (token: RefreshToken): Values => {
    const { tokenHash: _tokenHash, ...values } = token;
    return values;
};

class RefreshTokenRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private getModel: GetModelUseCase.Interface,
        private getEntryById: GetEntryByIdUseCase.Interface,
        private createEntry: CreateEntryUseCase.Interface,
        private updateEntry: UpdateEntryUseCase.Interface,
        private deleteMultipleEntries: DeleteMultipleEntriesUseCase.Interface,
        private listLatestEntries: ListLatestEntriesUseCase.Interface
    ) {}

    async create(token: RefreshToken) {
        const model = await loadModel(this.getModel, REFRESH_TOKEN_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        return createRecord<Values>(this.createEntry, model.value, {
            id: token.tokenHash,
            values: toValues(token),
            expiresAt: token.expiresAt
        });
    }

    async get(tokenHash: string) {
        const model = await loadModel(this.getModel, REFRESH_TOKEN_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const result = await getRecord<Values>(this.getEntryById, model.value, tokenHash);
        if (result.isFail()) {
            return Result.fail(result.error);
        }

        const record = result.value;
        if (!record || Expiry.at(record.values.expiresAt).hasPassed(Date.now())) {
            return Result.ok(null);
        }

        const token: RefreshToken = {
            ...record.values,
            tokenHash: record.id,
            rotatedAt: record.values.rotatedAt ?? null
        };
        return Result.ok(token);
    }

    async markRotated(tokenHash: string, rotatedAt: number) {
        const model = await loadModel(this.getModel, REFRESH_TOKEN_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        return updateRecord<Values>(this.updateEntry, model.value, tokenHash, {
            status: "rotated",
            rotatedAt
        });
    }

    async deleteByGrant(grantId: string) {
        const model = await loadModel(this.getModel, REFRESH_TOKEN_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const result = await listRecords<Values>(this.listLatestEntries, model.value, {
            where: { grantId },
            limit: LIST_LIMIT
        });
        if (result.isFail()) {
            return Result.fail(result.error);
        }

        const ids = result.value.map(record => record.id);
        return deleteRecords(this.deleteMultipleEntries, model.value, ids);
    }
}

export const RefreshTokenRepository = RepositoryAbstraction.createImplementation({
    implementation: RefreshTokenRepositoryImpl,
    dependencies: [
        GetModelUseCase,
        GetEntryByIdUseCase,
        CreateEntryUseCase,
        UpdateEntryUseCase,
        DeleteMultipleEntriesUseCase,
        ListLatestEntriesUseCase
    ]
});
