import { Result } from "@webiny/feature/api";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { AUTHORIZATION_CODE_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { AuthorizationCode } from "~/api/domain/AuthorizationCode.js";
import { AuthorizationCodeModelProvider } from "../shared/abstractions.js";
import { AuthorizationCodeEntryMapper } from "../shared/AuthorizationCodeEntryMapper.js";
import { GetAuthorizationCodeRepository as RepositoryAbstraction } from "./abstractions.js";

class GetAuthorizationCodeRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private getEntryById: GetEntryByIdUseCase.Interface,
        private modelProvider: AuthorizationCodeModelProvider.Interface
    ) {}

    async execute(
        codeHash: string
    ): Promise<Result<AuthorizationCode | null, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        // Every OAuth record has one revision.
        const result = await this.getEntryById.execute(model.value, `${codeHash}#0001`);
        if (result.isFail()) {
            // A code that doesn't exist is an ordinary answer for a presented code.
            if (result.error.code === "Cms/Entry/NotFound") {
                return Result.ok(null);
            }
            return Result.fail(
                OAuthPersistenceError.from(AUTHORIZATION_CODE_MODEL_ID, result.error)
            );
        }

        // Storage may not have deleted an expired code yet.
        const code = AuthorizationCodeEntryMapper.toAuthorizationCode(result.value);
        if (code.hasExpired(Date.now())) {
            return Result.ok(null);
        }
        return Result.ok(code);
    }
}

export const GetAuthorizationCodeRepository = RepositoryAbstraction.createImplementation({
    implementation: GetAuthorizationCodeRepositoryImpl,
    dependencies: [GetEntryByIdUseCase, AuthorizationCodeModelProvider]
});
