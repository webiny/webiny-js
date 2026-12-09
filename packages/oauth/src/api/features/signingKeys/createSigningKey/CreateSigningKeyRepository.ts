import { Result } from "@webiny/feature/api";
import { Encryption } from "@webiny/api-core/features/encryption/index.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { SIGNING_KEY_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { SigningKey } from "~/api/domain/SigningKey.js";
import { SigningKeyModelProvider } from "../shared/abstractions.js";
import { SigningKeyEntryMapper } from "../shared/SigningKeyEntryMapper.js";
import { CreateSigningKeyRepository as RepositoryAbstraction } from "./abstractions.js";

class CreateSigningKeyRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private createEntry: CreateEntryUseCase.Interface,
        private encryption: Encryption.Interface,
        private modelProvider: SigningKeyModelProvider.Interface
    ) {}

    async execute(key: SigningKey): Promise<Result<void, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const privateKey = await this.encryption.encrypt(JSON.stringify(key.privateJwk));

        // A signing key never expires: rotation adds keys.
        const result = await this.createEntry.execute(model.value, {
            id: key.kid,
            values: SigningKeyEntryMapper.toValues(key, privateKey)
        });
        if (result.isFail()) {
            return Result.fail(OAuthPersistenceError.from(SIGNING_KEY_MODEL_ID, result.error));
        }
        return Result.ok();
    }
}

export const CreateSigningKeyRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateSigningKeyRepositoryImpl,
    dependencies: [CreateEntryUseCase, Encryption, SigningKeyModelProvider]
});
