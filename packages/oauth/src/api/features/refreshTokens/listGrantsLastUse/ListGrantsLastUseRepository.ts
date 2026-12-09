import { Result } from "@webiny/feature/api";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { REFRESH_TOKEN_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import { GrantLastUses } from "~/api/domain/GrantLastUses.js";
import type { RefreshToken } from "~/api/domain/RefreshToken.js";
import type { RefreshTokenStatus } from "~/api/domain/types.js";
import { RefreshTokenEntryMapper } from "../shared/RefreshTokenEntryMapper.js";
import { RefreshTokenModelProvider } from "../shared/abstractions.js";
import { ListGrantsLastUseRepository as RepositoryAbstraction } from "./abstractions.js";

// The most entries one list call reads.
const PAGE_SIZE = 100;

// The most grant ids one `grantId_in` filter holds, so the query stays small on every storage.
const GRANT_BATCH_SIZE = 100;

// How many batches are read at the same time.
const CONCURRENT_BATCHES = 5;

// A grant has one active token, so a batch never gets near this; it bounds the reads all the same.
const BATCH_READ_LIMIT = GRANT_BATCH_SIZE * 2;

// Only the token a grant can still refresh with: one per grant, the newest it was issued.
const ACTIVE: RefreshTokenStatus = "active";

class ListGrantsLastUseRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private listLatestEntries: ListLatestEntriesUseCase.Interface,
        private modelProvider: RefreshTokenModelProvider.Interface
    ) {}

    async execute(grantIds: string[]): Promise<Result<GrantLastUses, RepositoryAbstraction.Error>> {
        if (grantIds.length === 0) {
            return Result.ok(GrantLastUses.none());
        }

        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const batches: string[][] = [];
        for (let start = 0; start < grantIds.length; start += GRANT_BATCH_SIZE) {
            batches.push(grantIds.slice(start, start + GRANT_BATCH_SIZE));
        }

        const tokens: RefreshToken[] = [];
        for (let start = 0; start < batches.length; start += CONCURRENT_BATCHES) {
            const results = await Promise.all(
                batches
                    .slice(start, start + CONCURRENT_BATCHES)
                    .map(batch => this.readBatch(model.value, batch))
            );
            for (const result of results) {
                if (result.isFail()) {
                    return Result.fail(result.error);
                }
                tokens.push(...result.value);
            }
        }

        return Result.ok(GrantLastUses.fromRefreshTokens(tokens));
    }

    private async readBatch(
        model: CmsModel,
        grantIds: string[]
    ): Promise<Result<RefreshToken[], RepositoryAbstraction.Error>> {
        const tokens: RefreshToken[] = [];
        let after: string | undefined;
        do {
            const result = await this.listLatestEntries.execute(model, {
                where: { values: { grantId_in: grantIds, status: ACTIVE } },
                limit: Math.min(PAGE_SIZE, BATCH_READ_LIMIT - tokens.length),
                after
            });
            if (result.isFail()) {
                return Result.fail(
                    OAuthPersistenceError.from(REFRESH_TOKEN_MODEL_ID, result.error)
                );
            }

            tokens.push(...result.value.entries.map(RefreshTokenEntryMapper.toRefreshToken));

            const { hasMoreItems, cursor } = result.value.meta;
            after = hasMoreItems && cursor ? cursor : undefined;
        } while (after && tokens.length < BATCH_READ_LIMIT);

        return Result.ok(tokens);
    }
}

export const ListGrantsLastUseRepository = RepositoryAbstraction.createImplementation({
    implementation: ListGrantsLastUseRepositoryImpl,
    dependencies: [ListLatestEntriesUseCase, RefreshTokenModelProvider]
});
