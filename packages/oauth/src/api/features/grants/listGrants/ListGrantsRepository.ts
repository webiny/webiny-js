import { Result } from "@webiny/feature/api";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { GRANT_MODEL_ID } from "~/api/domain/constants.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { Grant } from "~/api/domain/Grant.js";
import { GrantModelProvider } from "../shared/abstractions.js";
import { GrantEntryMapper } from "../shared/GrantEntryMapper.js";
import type { GrantListFilter } from "./abstractions.js";
import { ListGrantsRepository as RepositoryAbstraction } from "./abstractions.js";

// The most entries one list call reads.
const PAGE_SIZE = 100;

// More grants than one user or tenant could reasonably hold.
const LIST_LIMIT = 10000;

class ListGrantsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private listLatestEntries: ListLatestEntriesUseCase.Interface,
        private modelProvider: GrantModelProvider.Interface
    ) {}

    async execute(filter: GrantListFilter): Promise<Result<Grant[], RepositoryAbstraction.Error>> {
        const model = await this.modelProvider.get();
        if (model.isFail()) {
            return Result.fail(model.error);
        }

        const where: Record<string, string | string[]> = {};
        if (filter.tenant) {
            // Any grant whose tenants include it.
            where.tenants_in = [filter.tenant];
        }
        if (filter.identityId) {
            where.identityId = filter.identityId;
        }

        const now = Date.now();
        const grants: Grant[] = [];
        let read = 0;
        let after: string | undefined;
        do {
            const result = await this.listLatestEntries.execute(model.value, {
                where: { values: where },
                limit: Math.min(PAGE_SIZE, LIST_LIMIT - read),
                after
            });
            if (result.isFail()) {
                return Result.fail(OAuthPersistenceError.from(GRANT_MODEL_ID, result.error));
            }

            for (const entry of result.value.entries) {
                read++;
                const grant = GrantEntryMapper.toGrant(entry);
                if (!filter.includeExpired && grant.hasExpired(now)) {
                    continue;
                }
                grants.push(grant);
            }

            const { hasMoreItems, cursor } = result.value.meta;
            after = hasMoreItems && cursor ? cursor : undefined;
        } while (after && read < LIST_LIMIT);

        return Result.ok(grants);
    }
}

export const ListGrantsRepository = RepositoryAbstraction.createImplementation({
    implementation: ListGrantsRepositoryImpl,
    dependencies: [ListLatestEntriesUseCase, GrantModelProvider]
});
