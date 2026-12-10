import { Result } from "@webiny/feature/api";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { GRANT_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { Grant } from "~/api/domain/Grant.js";
import { GrantModelProvider } from "../shared/abstractions.js";
import { GrantEntryMapper } from "../shared/GrantEntryMapper.js";
import { CreateGrantRepository as RepositoryAbstraction } from "./abstractions.js";

class CreateGrantRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private createEntry: CreateEntryUseCase.Interface,
        private modelProvider: GrantModelProvider.Interface
    ) {}

    async execute(grant: Grant): Promise<Result<void, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        // Given to the CMS as the entry's `expiresAt`: DynamoDB's TTL deletes it on its own.
        const result = await this.createEntry.execute(model.value, {
            id: grant.id,
            values: GrantEntryMapper.toValues(grant),
            expiresAt: new Date(grant.expiresAt)
        });
        if (result.isFail()) {
            return Result.fail(OAuthPersistenceError.from(GRANT_MODEL_ID, result.error));
        }
        return Result.ok();
    }
}

export const CreateGrantRepository = RepositoryAbstraction.createImplementation({
    implementation: CreateGrantRepositoryImpl,
    dependencies: [CreateEntryUseCase, GrantModelProvider]
});
