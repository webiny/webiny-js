import { Result } from "@webiny/feature/api";
import { Encryption } from "@webiny/api-core/features/encryption/index.js";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { SIGNING_KEY_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { SigningKey } from "~/api/domain/SigningKey.js";
import type { PrivateSigningJwk } from "~/api/domain/types.js";
import { SigningKeyModelProvider } from "../shared/abstractions.js";
import { SigningKeyEntryMapper } from "../shared/SigningKeyEntryMapper.js";
import { ListSigningKeysRepository as RepositoryAbstraction } from "./abstractions.js";

// A deployment rotates its key rarely; this is far more keys than it will ever hold.
const LIST_LIMIT = 100;

class ListSigningKeysRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private listLatestEntries: ListLatestEntriesUseCase.Interface,
        private encryption: Encryption.Interface,
        private modelProvider: SigningKeyModelProvider.Interface
    ) {}

    async execute(): Promise<Result<SigningKey[], RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        // One page holds them all.
        const result = await this.listLatestEntries.execute(model.value, { limit: LIST_LIMIT });
        if (result.isFail()) {
            return Result.fail(OAuthPersistenceError.from(SIGNING_KEY_MODEL_ID, result.error));
        }

        const keys: SigningKey[] = [];
        for (const entry of SigningKeyEntryMapper.oldestFirst(result.value.entries)) {
            const privateJwk = await this.decrypt(entry);
            if (privateJwk.isFail()) {
                return Result.fail(privateJwk.error);
            }
            keys.push(SigningKeyEntryMapper.toSigningKey(entry, privateJwk.value));
        }
        return Result.ok(keys);
    }

    private async decrypt(
        entry: CmsEntry
    ): Promise<Result<PrivateSigningJwk, OAuthPersistenceError>> {
        try {
            const json = await this.encryption.decrypt(
                SigningKeyEntryMapper.toEncryptedPrivateKey(entry)
            );
            return Result.ok(JSON.parse(json));
        } catch (error) {
            const reason = error instanceof Error ? error.message : String(error);
            const message = `Could not decrypt the signing key "${entry.entryId}": ${reason}`;
            return Result.fail(new OAuthPersistenceError(SIGNING_KEY_MODEL_ID, { message }));
        }
    }
}

export const ListSigningKeysRepository = RepositoryAbstraction.createImplementation({
    implementation: ListSigningKeysRepositoryImpl,
    dependencies: [ListLatestEntriesUseCase, Encryption, SigningKeyModelProvider]
});
