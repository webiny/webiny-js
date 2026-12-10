import { Result } from "@webiny/feature/api";
import { DeleteMultipleEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteMultipleEntries/index.js";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { REFRESH_TOKEN_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import { RefreshTokenModelProvider } from "../shared/abstractions.js";
import { DeleteGrantRefreshTokensRepository as RepositoryAbstraction } from "./abstractions.js";

// The most entries one list call reads.
const PAGE_SIZE = 100;

// A grant rotates its token at most once per access token lifetime, so it never gets near this.
const LIST_LIMIT = 10000;

// The most entries `DeleteMultipleEntriesUseCase` takes at once.
const DELETE_BATCH_SIZE = 50;

class DeleteGrantRefreshTokensRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private listLatestEntries: ListLatestEntriesUseCase.Interface,
        private deleteMultipleEntries: DeleteMultipleEntriesUseCase.Interface,
        private modelProvider: RefreshTokenModelProvider.Interface
    ) {}

    async execute(grantId: string): Promise<Result<void, RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const ids: string[] = [];
        let after: string | undefined;
        do {
            const result = await this.listLatestEntries.execute(model.value, {
                where: { values: { grantId } },
                limit: Math.min(PAGE_SIZE, LIST_LIMIT - ids.length),
                after
            });
            if (result.isFail()) {
                return Result.fail(
                    OAuthPersistenceError.from(REFRESH_TOKEN_MODEL_ID, result.error)
                );
            }

            ids.push(...result.value.entries.map(entry => entry.entryId));

            const { hasMoreItems, cursor } = result.value.meta;
            after = hasMoreItems && cursor ? cursor : undefined;
        } while (after && ids.length < LIST_LIMIT);

        // In as few storage calls as the CMS allows.
        for (let start = 0; start < ids.length; start += DELETE_BATCH_SIZE) {
            const entries = ids.slice(start, start + DELETE_BATCH_SIZE);
            const result = await this.deleteMultipleEntries.execute(model.value, { entries });
            if (result.isFail()) {
                return Result.fail(
                    OAuthPersistenceError.from(REFRESH_TOKEN_MODEL_ID, result.error)
                );
            }
        }
        return Result.ok();
    }
}

export const DeleteGrantRefreshTokensRepository = RepositoryAbstraction.createImplementation({
    implementation: DeleteGrantRefreshTokensRepositoryImpl,
    dependencies: [
        ListLatestEntriesUseCase,
        DeleteMultipleEntriesUseCase,
        RefreshTokenModelProvider
    ]
});
