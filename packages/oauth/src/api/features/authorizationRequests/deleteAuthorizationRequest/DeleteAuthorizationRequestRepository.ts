import { Result } from "@webiny/feature/api";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { AUTHORIZATION_REQUEST_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import { AuthorizationRequestModelProvider } from "../shared/abstractions.js";
import { DeleteAuthorizationRequestRepository as RepositoryAbstraction } from "./abstractions.js";

class DeleteAuthorizationRequestRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private deleteEntry: DeleteEntryUseCase.Interface,
        private modelProvider: AuthorizationRequestModelProvider.Interface
    ) {}

    async execute(id: string): Promise<Result<void, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const result = await this.deleteEntry.execute(model.value, id, { permanently: true });
        // Already gone is what the caller wanted.
        if (result.isFail() && result.error.code !== "Cms/Entry/NotFound") {
            return Result.fail(
                OAuthPersistenceError.from(AUTHORIZATION_REQUEST_MODEL_ID, result.error)
            );
        }
        return Result.ok();
    }
}

export const DeleteAuthorizationRequestRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteAuthorizationRequestRepositoryImpl,
    dependencies: [DeleteEntryUseCase, AuthorizationRequestModelProvider]
});
