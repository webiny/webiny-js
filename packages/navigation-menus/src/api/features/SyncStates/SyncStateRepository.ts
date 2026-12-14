import { Result } from "@webiny/feature/api";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { CreateEntryDataFactory } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { UpdateEntryDataFactory } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { CreateEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { UpdateEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { DeleteMultipleEntriesRepository } from "@webiny/api-headless-cms/features/contentEntry/DeleteMultipleEntries/index.js";
import { ListEntriesRepository } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { GetLatestRevisionByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import { GetLatestEntriesByIdsRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestEntriesByIds/index.js";
import { CmsWhereMapper } from "@webiny/api-headless-cms/features/whereMapper/abstractions.js";
import { CmsSortMapper } from "@webiny/api-headless-cms/features/sortMapper/abstractions.js";
import { NavigationMenuSyncStateTransformer } from "~/api/features/Transformers/NavigationMenuSyncStateTransformer/abstractions.js";
import { SyncStateRepository as RepositoryAbstraction } from "./abstractions.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NAVIGATION_MENU_SYNC_STATE_MODEL_ID } from "~/api/domain/constants.js";
import { ENTRY_NOT_FOUND_CODE } from "~/api/domain/constants.js";
import { SyncStateRecordId } from "~/api/domain/SyncStateRecordId.js";
import { SyncStatePatchMerger } from "~/api/domain/SyncStatePatchMerger.js";
import type { NavigationMenuSyncState } from "~/api/domain/NavigationMenuSyncState.js";
import type { NavigationMenuSyncStatePatch } from "~/api/domain/NavigationMenuSyncState.js";
import type { NavigationMenuSyncStateValues } from "~/api/domain/NavigationMenuSyncState.js";

const PAGE_SIZE = 1000;

class SyncStateRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModelRepository: GetModelRepository.Interface,
        private readonly getLatestRevisionRepository: GetLatestRevisionByEntryIdRepository.Interface,
        private readonly getLatestEntriesByIdsRepository: GetLatestEntriesByIdsRepository.Interface,
        private readonly listEntriesRepository: ListEntriesRepository.Interface,
        private readonly createEntryDataFactory: CreateEntryDataFactory.Interface,
        private readonly createEntryRepository: CreateEntryRepository.Interface,
        private readonly updateEntryDataFactory: UpdateEntryDataFactory.Interface,
        private readonly updateEntryRepository: UpdateEntryRepository.Interface,
        private readonly deleteMultipleEntriesRepository: DeleteMultipleEntriesRepository.Interface,
        private readonly whereMapper: CmsWhereMapper.Interface,
        private readonly sortMapper: CmsSortMapper.Interface,
        private readonly transformer: NavigationMenuSyncStateTransformer.Interface
    ) {}

    async getMany(
        menuIds: string[]
    ): Promise<Result<NavigationMenuSyncState[], NavigationMenuPersistenceError>> {
        try {
            if (menuIds.length === 0) {
                return Result.ok([]);
            }

            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_SYNC_STATE_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const recordIds = menuIds.map(menuId => SyncStateRecordId.from(menuId).toString());
            const entriesResult =
                await this.getLatestEntriesByIdsRepository.execute<NavigationMenuSyncStateValues>(
                    modelResult.value,
                    recordIds
                );
            if (entriesResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(entriesResult.error));
            }

            return Result.ok(entriesResult.value.map(e => this.transformer.fromStorage(e)));
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }

    async listByWatchIds(
        watchIds: string[]
    ): Promise<Result<NavigationMenuSyncState[], NavigationMenuPersistenceError>> {
        try {
            // OpenSearch throws on an empty `_in` array.
            if (watchIds.length === 0) {
                return Result.ok([]);
            }

            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_SYNC_STATE_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const items: NavigationMenuSyncState[] = [];
            let after: string | null | undefined = undefined;
            const mappedWhere = this.whereMapper.map({
                fields: modelResult.value.fields,
                input: { systemWatchIds_in: watchIds }
            });
            const sort = this.sortMapper.map({
                fields: modelResult.value.fields,
                input: ["menuId_ASC"]
            });
            do {
                const listResult: Awaited<
                    ListEntriesRepository.Return<NavigationMenuSyncStateValues>
                > = await this.listEntriesRepository.execute<NavigationMenuSyncStateValues>(
                    modelResult.value,
                    {
                        where: { ...mappedWhere, latest: true },
                        sort,
                        limit: PAGE_SIZE,
                        after
                    }
                );
                if (listResult.isFail()) {
                    return Result.fail(NavigationMenuPersistenceError.from(listResult.error));
                }
                const { entries, meta } = listResult.value;
                const pageStates = entries.map(e => this.transformer.fromStorage(e));
                items.push(...pageStates);
                after = meta.hasMoreItems ? meta.cursor : null;
            } while (after);

            return Result.ok(items);
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }

    async update(
        menuId: string,
        patch: NavigationMenuSyncStatePatch
    ): Promise<Result<NavigationMenuSyncState, NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_SYNC_STATE_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const id = SyncStateRecordId.from(menuId).toString();
            const entryResult =
                await this.getLatestRevisionRepository.execute<NavigationMenuSyncStateValues>(
                    modelResult.value,
                    { id }
                );
            if (entryResult.isFail() && entryResult.error.code !== ENTRY_NOT_FOUND_CODE) {
                return Result.fail(NavigationMenuPersistenceError.from(entryResult.error));
            }

            let stored: NavigationMenuSyncState | undefined;
            if (entryResult.isOk()) {
                stored = this.transformer.fromStorage(entryResult.value);
            }

            const merged = SyncStatePatchMerger.merge(menuId, stored, patch);
            const values = this.transformer.toStorage(merged);

            if (!entryResult.isOk()) {
                const createValues = values as NavigationMenuSyncStateValues;
                const { entry } =
                    await this.createEntryDataFactory.create<NavigationMenuSyncStateValues>(
                        modelResult.value,
                        { id, values: createValues }
                    );
                const createResult = await this.createEntryRepository.execute(
                    modelResult.value,
                    entry
                );
                if (createResult.isFail()) {
                    return Result.fail(NavigationMenuPersistenceError.from(createResult.error));
                }
                return Result.ok(this.transformer.fromStorage(entry));
            }

            const dataResult =
                await this.updateEntryDataFactory.create<NavigationMenuSyncStateValues>(
                    modelResult.value,
                    { values },
                    entryResult.value
                );
            if (dataResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(dataResult.error));
            }
            const { entry } = dataResult.value;
            const updateResult = await this.updateEntryRepository.execute(modelResult.value, entry);
            if (updateResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(updateResult.error));
            }

            return Result.ok(this.transformer.fromStorage(entry));
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }

    async deleteMany(menuIds: string[]): Promise<Result<void, NavigationMenuPersistenceError>> {
        try {
            if (menuIds.length === 0) {
                return Result.ok();
            }

            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_SYNC_STATE_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const recordIds = menuIds.map(menuId => SyncStateRecordId.from(menuId).toString());
            const deleteResult = await this.deleteMultipleEntriesRepository.execute(
                modelResult.value,
                recordIds
            );
            if (deleteResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(deleteResult.error));
            }

            return Result.ok();
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }
}

export const SyncStateRepository = RepositoryAbstraction.createImplementation({
    implementation: SyncStateRepositoryImpl,
    dependencies: [
        GetModelRepository,
        GetLatestRevisionByEntryIdRepository,
        GetLatestEntriesByIdsRepository,
        ListEntriesRepository,
        CreateEntryDataFactory,
        CreateEntryRepository,
        UpdateEntryDataFactory,
        UpdateEntryRepository,
        DeleteMultipleEntriesRepository,
        CmsWhereMapper,
        CmsSortMapper,
        NavigationMenuSyncStateTransformer
    ]
});
