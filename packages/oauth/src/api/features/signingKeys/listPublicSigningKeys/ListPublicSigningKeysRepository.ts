import { Result } from "@webiny/feature/api";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { SIGNING_KEY_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { PublicSigningJwk } from "~/api/domain/types.js";
import { SigningKeyModelProvider } from "../shared/abstractions.js";
import { SigningKeyEntryMapper } from "../shared/SigningKeyEntryMapper.js";
import { ListPublicSigningKeysRepository as RepositoryAbstraction } from "./abstractions.js";

// A deployment rotates its key rarely; this is far more keys than it will ever hold.
const LIST_LIMIT = 100;

class ListPublicSigningKeysRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private listLatestEntries: ListLatestEntriesUseCase.Interface,
        private modelProvider: SigningKeyModelProvider.Interface
    ) {}

    async execute(): Promise<Result<PublicSigningJwk[], RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        // One page holds them all.
        const result = await this.listLatestEntries.execute(model.value, { limit: LIST_LIMIT });
        if (result.isFail()) {
            return Result.fail(OAuthPersistenceError.from(SIGNING_KEY_MODEL_ID, result.error));
        }

        const entries = SigningKeyEntryMapper.oldestFirst(result.value.entries);
        return Result.ok(entries.map(entry => SigningKeyEntryMapper.toPublicJwk(entry)));
    }
}

export const ListPublicSigningKeysRepository = RepositoryAbstraction.createImplementation({
    implementation: ListPublicSigningKeysRepositoryImpl,
    dependencies: [ListLatestEntriesUseCase, SigningKeyModelProvider]
});
