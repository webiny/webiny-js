import { Result } from "@webiny/feature/api";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { GRANT_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import { GrantModelProvider } from "../shared/abstractions.js";
import type { GrantChanges } from "./abstractions.js";
import { UpdateGrantRepository as RepositoryAbstraction } from "./abstractions.js";

class UpdateGrantRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private updateEntry: UpdateEntryUseCase.Interface,
        private modelProvider: GrantModelProvider.Interface
    ) {}

    async execute(
        id: string,
        changes: GrantChanges
    ): Promise<Result<void, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const result = await this.updateEntry.execute(model.value, `${id}#0001`, {
            values: changes
        });
        if (result.isFail()) {
            return Result.fail(OAuthPersistenceError.from(GRANT_MODEL_ID, result.error));
        }
        return Result.ok();
    }
}

export const UpdateGrantRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateGrantRepositoryImpl,
    dependencies: [UpdateEntryUseCase, GrantModelProvider]
});
