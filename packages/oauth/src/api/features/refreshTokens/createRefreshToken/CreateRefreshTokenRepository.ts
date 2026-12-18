import { Result } from "@webiny/feature/api";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { REFRESH_TOKEN_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { RefreshToken } from "~/api/domain/RefreshToken.js";
import { RefreshTokenModelProvider } from "../shared/abstractions.js";
import { RefreshTokenEntryMapper } from "../shared/RefreshTokenEntryMapper.js";
import { CreateRefreshTokenRepository as RepositoryAbstraction } from "./abstractions.js";

class CreateRefreshTokenRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private createEntry: CreateEntryUseCase.Interface,
        private modelProvider: RefreshTokenModelProvider.Interface
    ) {}

    async execute(token: RefreshToken): Promise<Result<void, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        // Given to the CMS as the entry's `expiresAt`: DynamoDB's TTL deletes it on its own.
        const result = await this.createEntry.execute(model.value, {
            id: token.tokenHash,
            values: RefreshTokenEntryMapper.toValues(token),
            expiresAt: new Date(token.expiresAt)
        });
        if (result.isFail()) {
            return Result.fail(OAuthPersistenceError.from(REFRESH_TOKEN_MODEL_ID, result.error));
        }
        return Result.ok();
    }
}

export const CreateRefreshTokenRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateRefreshTokenRepositoryImpl,
    dependencies: [CreateEntryUseCase, RefreshTokenModelProvider]
});
