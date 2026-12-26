import { Result } from "@webiny/feature/api";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { AUTHORIZATION_REQUEST_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { AuthorizationRequest } from "~/api/domain/AuthorizationRequest.js";
import { AuthorizationRequestModelProvider } from "../shared/abstractions.js";
import { AuthorizationRequestEntryMapper } from "../shared/AuthorizationRequestEntryMapper.js";
import { CreateAuthorizationRequestRepository as RepositoryAbstraction } from "./abstractions.js";

class CreateAuthorizationRequestRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private createEntry: CreateEntryUseCase.Interface,
        private modelProvider: AuthorizationRequestModelProvider.Interface
    ) {}

    async execute(
        request: AuthorizationRequest
    ): Promise<Result<void, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        // Given to the CMS as the entry's `expiresAt`: DynamoDB's TTL deletes it on its own.
        const result = await this.createEntry.execute(model.value, {
            id: request.id,
            values: AuthorizationRequestEntryMapper.toValues(request),
            expiresAt: new Date(request.expiresAt)
        });
        if (result.isFail()) {
            return Result.fail(
                OAuthPersistenceError.from(AUTHORIZATION_REQUEST_MODEL_ID, result.error)
            );
        }
        return Result.ok();
    }
}

export const CreateAuthorizationRequestRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateAuthorizationRequestRepositoryImpl,
    dependencies: [CreateEntryUseCase, AuthorizationRequestModelProvider]
});
