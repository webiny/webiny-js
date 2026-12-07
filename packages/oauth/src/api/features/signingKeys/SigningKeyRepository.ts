import { Result } from "@webiny/feature/api";
import { Encryption } from "@webiny/api-core/features/encryption/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { SIGNING_ALGORITHM } from "~/api/domain/constants.js";
import { SIGNING_KEY_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { PrivateSigningJwk } from "~/api/domain/types.js";
import type { PublicSigningJwk } from "~/api/domain/types.js";
import type { SigningKey } from "~/api/domain/types.js";
import type { OAuthRecord } from "~/api/features/shared/cmsEntries.js";
import { createRecord, listRecords, loadModel } from "~/api/features/shared/cmsEntries.js";
import { SigningKeyRepository as RepositoryAbstraction } from "./abstractions.js";

interface Values {
    algorithm: string;
    publicJwk: PublicSigningJwk;
    // The private JWK as JSON, encrypted.
    privateKey: string;
    createdAt: number;
}

// A deployment rotates its key rarely; this is far more keys than it will ever hold.
const LIST_LIMIT = 100;

// Oldest first; two keys created in the same millisecond are ordered by id.
const byAge = (a: OAuthRecord<Values>, b: OAuthRecord<Values>): number => {
    return a.values.createdAt - b.values.createdAt || a.id.localeCompare(b.id);
};

class SigningKeyRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private getModel: GetModelUseCase.Interface,
        private createEntry: CreateEntryUseCase.Interface,
        private listLatestEntries: ListLatestEntriesUseCase.Interface,
        private encryption: Encryption.Interface
    ) {}

    async list() {
        const records = await this.listRecords();
        if (records.isFail()) {
            return Result.fail(records.error);
        }

        const keys: SigningKey[] = [];
        for (const record of records.value) {
            let privateJwk: PrivateSigningJwk;
            try {
                const json = await this.encryption.decrypt(record.values.privateKey);
                privateJwk = JSON.parse(json);
            } catch (error) {
                const reason = error instanceof Error ? error.message : String(error);
                const message = `Could not decrypt the signing key "${record.id}": ${reason}`;
                return Result.fail(new OAuthPersistenceError(SIGNING_KEY_MODEL_ID, { message }));
            }

            keys.push({
                kid: record.id,
                publicJwk: record.values.publicJwk,
                privateJwk,
                createdAt: record.values.createdAt
            });
        }
        return Result.ok(keys);
    }

    async listPublic() {
        const records = await this.listRecords();
        if (records.isFail()) {
            return Result.fail(records.error);
        }
        return Result.ok(records.value.map(record => record.values.publicJwk));
    }

    async create(key: SigningKey) {
        const model = await loadModel(this.getModel, SIGNING_KEY_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const privateJson = JSON.stringify(key.privateJwk);
        const privateKey = await this.encryption.encrypt(privateJson);

        return createRecord<Values>(this.createEntry, model.value, {
            id: key.kid,
            values: {
                algorithm: SIGNING_ALGORITHM,
                publicJwk: key.publicJwk,
                privateKey,
                createdAt: key.createdAt
            },
            expiresAt: null
        });
    }

    private async listRecords(): Promise<Result<OAuthRecord<Values>[], OAuthPersistenceError>> {
        const model = await loadModel(this.getModel, SIGNING_KEY_MODEL_ID);
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const result = await listRecords<Values>(this.listLatestEntries, model.value, {
            where: {},
            limit: LIST_LIMIT
        });
        if (result.isFail()) {
            return Result.fail(result.error);
        }
        return Result.ok([...result.value].sort(byAge));
    }
}

export const SigningKeyRepository = RepositoryAbstraction.createImplementation({
    implementation: SigningKeyRepositoryImpl,
    dependencies: [GetModelUseCase, CreateEntryUseCase, ListLatestEntriesUseCase, Encryption]
});
