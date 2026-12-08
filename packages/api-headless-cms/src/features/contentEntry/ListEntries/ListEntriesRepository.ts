import { Result } from "@webiny/feature/api";
import { ListEntriesRepository as RepositoryAbstraction } from "./abstractions.js";
import { EntryPersistenceError } from "~/domain/contentEntry/errors.js";
import type { CmsEntryListParams } from "~/types/index.js";
import type { CmsEntryMeta } from "~/types/index.js";
import type { CmsEntryStorageOperationsListParams } from "~/types/index.js";
import type { CmsEntryStorageOperationsListResponse } from "~/types/index.js";
import type { CmsEntryValues } from "~/types/index.js";
import type { CmsModel } from "~/types/index.js";
import type { CmsStorageEntry } from "~/types/index.js";
import { ListEntriesStorageOperation } from "~/features/shared/storageOperations/entry/ListEntriesStorageOperation.js";
import { EntryFromStorageTransform } from "~/legacy/abstractions.js";
import { SearchableFieldsProvider } from "~/legacy/abstractions.js";
import { RuntimeTenant } from "~/features/runtimeTenant/abstractions.js";

/**
 * ListEntriesRepository - Fetches entries from storage and transforms them.
 * Returns entries with pagination metadata.
 */
class ListEntriesRepositoryImpl implements RepositoryAbstraction.Interface {
    public constructor(
        private searchableFieldsProvider: SearchableFieldsProvider.Interface,
        private entryFromStorageTransform: EntryFromStorageTransform.Interface,
        private listEntriesStorage: ListEntriesStorageOperation.Interface,
        private runtimeTenant: RuntimeTenant.Interface
    ) {}

    async execute<T extends CmsEntryValues>(
        initialModel: CmsModel,
        params: CmsEntryListParams
    ): RepositoryAbstraction.Return<T> {
        const model = this.runtimeTenant.assign(initialModel);

        try {
            const limit = params.limit && params.limit > 0 ? params.limit : 50;
            const sort = params.sort ?? ["createdOn_DESC"];
            const where: NonNullable<CmsEntryListParams["where"]> = params.where ?? {};

            if (where.location) {
                where.wbyAco_location = where.location;
                delete where.location;
            }

            const listParams: CmsEntryStorageOperationsListParams = {
                ...params,
                sort,
                limit,
                where,
                fields: this.searchableFieldsProvider({ fields: model.fields })
            };

            let result: CmsEntryStorageOperationsListResponse<CmsStorageEntry<T>> | undefined;
            try {
                result = await this.listEntriesStorage.execute<T>(model, listParams);
            } catch (ex) {
                return Result.fail(ex);
            }

            // Transform storage entries to domain entries
            const items = await Promise.all(
                result.items.map(async entry => {
                    return this.entryFromStorageTransform(model, entry);
                })
            );

            const meta: CmsEntryMeta = {
                hasMoreItems: result.hasMoreItems,
                totalCount: result.totalCount,
                cursor: result.hasMoreItems ? result.cursor : null
            };

            return Result.ok({ entries: items, meta });
        } catch (error) {
            return Result.fail(new EntryPersistenceError(error as Error));
        }
    }
}

export const ListEntriesRepository = RepositoryAbstraction.createImplementation({
    implementation: ListEntriesRepositoryImpl,
    dependencies: [
        SearchableFieldsProvider,
        EntryFromStorageTransform,
        ListEntriesStorageOperation,
        RuntimeTenant
    ]
});
