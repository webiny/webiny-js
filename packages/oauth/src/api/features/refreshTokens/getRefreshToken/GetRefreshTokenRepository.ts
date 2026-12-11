import { Result } from "@webiny/feature/api";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { REFRESH_TOKEN_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { RefreshToken } from "~/api/domain/RefreshToken.js";
import { RefreshTokenModelProvider } from "../shared/abstractions.js";
import { RefreshTokenEntryMapper } from "../shared/RefreshTokenEntryMapper.js";
import { GetRefreshTokenRepository as RepositoryAbstraction } from "./abstractions.js";

class GetRefreshTokenRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private getEntryById: GetEntryByIdUseCase.Interface,
        private modelProvider: RefreshTokenModelProvider.Interface
    ) {}

    async execute(
        tokenHash: string
    ): Promise<Result<RefreshToken | null, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        // Every OAuth record has one revision.
        const result = await this.getEntryById.execute(model.value, `${tokenHash}#0001`);
        if (result.isFail()) {
            // A token that doesn't exist is an ordinary answer for a presented token.
            if (result.error.code === "Cms/Entry/NotFound") {
                return Result.ok(null);
            }
            return Result.fail(OAuthPersistenceError.from(REFRESH_TOKEN_MODEL_ID, result.error));
        }

        // Storage may not have deleted an expired token yet.
        const token = RefreshTokenEntryMapper.toRefreshToken(result.value);
        if (token.hasExpired(Date.now())) {
            return Result.ok(null);
        }
        return Result.ok(token);
    }
}

export const GetRefreshTokenRepository = RepositoryAbstraction.createImplementation({
    implementation: GetRefreshTokenRepositoryImpl,
    dependencies: [GetEntryByIdUseCase, RefreshTokenModelProvider]
});
