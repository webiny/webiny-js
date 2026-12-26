import { Result } from "@webiny/feature/api";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { AUTHORIZATION_CODE_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { AuthorizationCode } from "~/api/domain/AuthorizationCode.js";
import { AuthorizationCodeModelProvider } from "../shared/abstractions.js";
import { AuthorizationCodeEntryMapper } from "../shared/AuthorizationCodeEntryMapper.js";
import { CreateAuthorizationCodeRepository as RepositoryAbstraction } from "./abstractions.js";

class CreateAuthorizationCodeRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private createEntry: CreateEntryUseCase.Interface,
        private modelProvider: AuthorizationCodeModelProvider.Interface
    ) {}

    async execute(code: AuthorizationCode): Promise<Result<void, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        // Given to the CMS as the entry's `expiresAt`: DynamoDB's TTL deletes it on its own.
        const result = await this.createEntry.execute(model.value, {
            id: code.codeHash,
            values: AuthorizationCodeEntryMapper.toValues(code),
            expiresAt: new Date(code.expiresAt)
        });
        if (result.isFail()) {
            return Result.fail(
                OAuthPersistenceError.from(AUTHORIZATION_CODE_MODEL_ID, result.error)
            );
        }
        return Result.ok();
    }
}

export const CreateAuthorizationCodeRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateAuthorizationCodeRepositoryImpl,
    dependencies: [CreateEntryUseCase, AuthorizationCodeModelProvider]
});
