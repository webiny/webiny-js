import { Result } from "@webiny/feature/api";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { REFRESH_TOKEN_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import { RefreshTokenModelProvider } from "../shared/abstractions.js";
import { DeleteRefreshTokenRepository as RepositoryAbstraction } from "./abstractions.js";

class DeleteRefreshTokenRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private deleteEntry: DeleteEntryUseCase.Interface,
        private modelProvider: RefreshTokenModelProvider.Interface
    ) {}

    async execute(tokenHash: string): Promise<Result<void, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const result = await this.deleteEntry.execute(model.value, tokenHash, {
            permanently: true
        });
        // Already gone is what the caller wanted.
        if (result.isFail() && result.error.code !== "Cms/Entry/NotFound") {
            return Result.fail(OAuthPersistenceError.from(REFRESH_TOKEN_MODEL_ID, result.error));
        }
        return Result.ok();
    }
}

export const DeleteRefreshTokenRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteRefreshTokenRepositoryImpl,
    dependencies: [DeleteEntryUseCase, RefreshTokenModelProvider]
});
