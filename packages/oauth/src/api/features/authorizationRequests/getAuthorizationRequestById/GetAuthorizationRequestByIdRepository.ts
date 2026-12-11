import { Result } from "@webiny/feature/api";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { AUTHORIZATION_REQUEST_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { AuthorizationRequest } from "~/api/domain/AuthorizationRequest.js";
import { AuthorizationRequestModelProvider } from "../shared/abstractions.js";
import { AuthorizationRequestEntryMapper } from "../shared/AuthorizationRequestEntryMapper.js";
import { GetAuthorizationRequestByIdRepository as RepositoryAbstraction } from "./abstractions.js";

class GetAuthorizationRequestByIdRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private getEntryById: GetEntryByIdUseCase.Interface,
        private modelProvider: AuthorizationRequestModelProvider.Interface
    ) {}

    async execute(
        id: string
    ): Promise<Result<AuthorizationRequest | null, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        // Every OAuth record has one revision.
        const result = await this.getEntryById.execute(model.value, `${id}#0001`);
        if (result.isFail()) {
            // Answered requests are deleted: missing is an ordinary answer.
            if (result.error.code === "Cms/Entry/NotFound") {
                return Result.ok(null);
            }
            return Result.fail(
                OAuthPersistenceError.from(AUTHORIZATION_REQUEST_MODEL_ID, result.error)
            );
        }

        // Storage may not have deleted an expired request yet.
        const request = AuthorizationRequestEntryMapper.toAuthorizationRequest(result.value);
        if (request.hasExpired(Date.now())) {
            return Result.ok(null);
        }
        return Result.ok(request);
    }
}

export const GetAuthorizationRequestByIdRepository = RepositoryAbstraction.createImplementation({
    implementation: GetAuthorizationRequestByIdRepositoryImpl,
    dependencies: [GetEntryByIdUseCase, AuthorizationRequestModelProvider]
});
