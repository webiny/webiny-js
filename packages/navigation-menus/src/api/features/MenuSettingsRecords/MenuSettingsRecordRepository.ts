import { Result } from "@webiny/feature/api";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { CreateEntryDataFactory } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { UpdateEntryDataFactory } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { CreateEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { UpdateEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { DeleteEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { ListEntriesRepository } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { GetLatestRevisionByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import { GetLatestEntriesByIdsRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestEntriesByIds/index.js";
import { CmsWhereMapper } from "@webiny/api-headless-cms/features/whereMapper/abstractions.js";
import { CmsSortMapper } from "@webiny/api-headless-cms/features/sortMapper/abstractions.js";
import { NavigationMenuSettingsTransformer } from "~/api/features/Transformers/NavigationMenuSettingsTransformer/abstractions.js";
import { MenuSettingsRecordRepository as RepositoryAbstraction } from "./abstractions.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NAVIGATION_MENU_SETTINGS_MODEL_ID } from "~/api/domain/constants.js";
import { ENTRY_NOT_FOUND_CODE } from "~/api/domain/constants.js";
import { SettingsRecordId } from "~/api/domain/SettingsRecordId.js";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSettingsStorageInput } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSettingsValues } from "~/api/domain/NavigationMenuSettingsRecord.js";

const MAX_RECORDS_PER_GROUP = 1000;
const PAGE_SIZE = 1000;

class MenuSettingsRecordRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModelRepository: GetModelRepository.Interface,
        private readonly getLatestRevisionRepository: GetLatestRevisionByEntryIdRepository.Interface,
        private readonly getLatestEntriesByIdsRepository: GetLatestEntriesByIdsRepository.Interface,
        private readonly listEntriesRepository: ListEntriesRepository.Interface,
        private readonly createEntryDataFactory: CreateEntryDataFactory.Interface,
        private readonly createEntryRepository: CreateEntryRepository.Interface,
        private readonly updateEntryDataFactory: UpdateEntryDataFactory.Interface,
        private readonly updateEntryRepository: UpdateEntryRepository.Interface,
        private readonly deleteEntryRepository: DeleteEntryRepository.Interface,
        private readonly whereMapper: CmsWhereMapper.Interface,
        private readonly sortMapper: CmsSortMapper.Interface,
        private readonly transformer: NavigationMenuSettingsTransformer.Interface
    ) {}

    async get(
        menuId: string
    ): Promise<Result<NavigationMenuSettingsRecord | null, NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_SETTINGS_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const entryResult =
                await this.getLatestRevisionRepository.execute<NavigationMenuSettingsValues>(
                    modelResult.value,
                    { id: SettingsRecordId.from(menuId).toString() }
                );
            if (entryResult.isFail()) {
                if (entryResult.error.code === ENTRY_NOT_FOUND_CODE) {
                    return Result.ok(null);
                }
                return Result.fail(NavigationMenuPersistenceError.from(entryResult.error));
            }

            return Result.ok(this.transformer.fromStorage(entryResult.value));
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }

    async getMany(
        menuIds: string[]
    ): Promise<Result<NavigationMenuSettingsRecord[], NavigationMenuPersistenceError>> {
        try {
            if (menuIds.length === 0) {
                return Result.ok([]);
            }

            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_SETTINGS_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const recordIds = menuIds.map(menuId => SettingsRecordId.from(menuId).toString());
            const entriesResult =
                await this.getLatestEntriesByIdsRepository.execute<NavigationMenuSettingsValues>(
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

    async listByGroup(
        groupId: string
    ): Promise<Result<NavigationMenuSettingsRecord[], NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_SETTINGS_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const listResult =
                await this.listEntriesRepository.execute<NavigationMenuSettingsValues>(
                    modelResult.value,
                    {
                        where: {
                            ...this.whereMapper.map({
                                fields: modelResult.value.fields,
                                input: { groupId }
                            }),
                            latest: true
                        },
                        limit: MAX_RECORDS_PER_GROUP
                    }
                );
            if (listResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(listResult.error));
            }

            return Result.ok(listResult.value.entries.map(e => this.transformer.fromStorage(e)));
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }

    async listByMenuIds(
        menuIds: string[]
    ): Promise<Result<NavigationMenuSettingsRecord[], NavigationMenuPersistenceError>> {
        try {
            if (menuIds.length === 0) {
                return Result.ok([]);
            }

            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_SETTINGS_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const listResult =
                await this.listEntriesRepository.execute<NavigationMenuSettingsValues>(
                    modelResult.value,
                    {
                        where: {
                            ...this.whereMapper.map({
                                fields: modelResult.value.fields,
                                input: { menuId_in: menuIds }
                            }),
                            latest: true
                        },
                        limit: menuIds.length
                    }
                );
            if (listResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(listResult.error));
            }

            return Result.ok(listResult.value.entries.map(e => this.transformer.fromStorage(e)));
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }

    async listByWatchIds(
        watchIds: string[]
    ): Promise<Result<NavigationMenuSettingsRecord[], NavigationMenuPersistenceError>> {
        try {
            // OpenSearch throws on an empty `_in` array.
            if (watchIds.length === 0) {
                return Result.ok([]);
            }

            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_SETTINGS_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const records: NavigationMenuSettingsRecord[] = [];
            let after: string | null | undefined = undefined;
            const mappedWhere = this.whereMapper.map({
                fields: modelResult.value.fields,
                input: { editorWatchIds_in: watchIds }
            });
            const sort = this.sortMapper.map({
                fields: modelResult.value.fields,
                input: ["menuId_ASC"]
            });
            do {
                const listResult: Awaited<
                    ListEntriesRepository.Return<NavigationMenuSettingsValues>
                > = await this.listEntriesRepository.execute<NavigationMenuSettingsValues>(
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
                const pageItems = entries.map(e => this.transformer.fromStorage(e));
                records.push(...pageItems);
                after = meta.hasMoreItems ? meta.cursor : null;
            } while (after);

            return Result.ok(records);
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }

    async create(
        record: NavigationMenuSettingsRecord
    ): Promise<Result<NavigationMenuSettingsRecord, NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_SETTINGS_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const storageValues = this.transformer.toStorage(record);
            const values = storageValues as NavigationMenuSettingsValues;
            const { entry } =
                await this.createEntryDataFactory.create<NavigationMenuSettingsValues>(
                    modelResult.value,
                    { id: SettingsRecordId.from(record.menuId).toString(), values }
                );

            const createResult = await this.createEntryRepository.execute(modelResult.value, entry);
            if (createResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(createResult.error));
            }

            return Result.ok(this.transformer.fromStorage(entry));
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }

    async update(
        menuId: string,
        patch: NavigationMenuSettingsStorageInput
    ): Promise<Result<NavigationMenuSettingsRecord, RepositoryAbstraction.Error>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_SETTINGS_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const entryResult =
                await this.getLatestRevisionRepository.execute<NavigationMenuSettingsValues>(
                    modelResult.value,
                    { id: SettingsRecordId.from(menuId).toString() }
                );
            if (entryResult.isFail()) {
                if (entryResult.error.code === ENTRY_NOT_FOUND_CODE) {
                    return Result.fail(new NavigationMenuNotFoundError(menuId));
                }
                return Result.fail(NavigationMenuPersistenceError.from(entryResult.error));
            }

            const dataResult =
                await this.updateEntryDataFactory.create<NavigationMenuSettingsValues>(
                    modelResult.value,
                    { values: this.transformer.toStorage(patch) },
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

    async delete(menuId: string): Promise<Result<void, RepositoryAbstraction.Error>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_SETTINGS_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const entryResult =
                await this.getLatestRevisionRepository.execute<NavigationMenuSettingsValues>(
                    modelResult.value,
                    { id: SettingsRecordId.from(menuId).toString() }
                );
            if (entryResult.isFail()) {
                if (entryResult.error.code === ENTRY_NOT_FOUND_CODE) {
                    return Result.fail(new NavigationMenuNotFoundError(menuId));
                }
                return Result.fail(NavigationMenuPersistenceError.from(entryResult.error));
            }

            const deleteResult = await this.deleteEntryRepository.execute(
                modelResult.value,
                entryResult.value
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

export const MenuSettingsRecordRepository = RepositoryAbstraction.createImplementation({
    implementation: MenuSettingsRecordRepositoryImpl,
    dependencies: [
        GetModelRepository,
        GetLatestRevisionByEntryIdRepository,
        GetLatestEntriesByIdsRepository,
        ListEntriesRepository,
        CreateEntryDataFactory,
        CreateEntryRepository,
        UpdateEntryDataFactory,
        UpdateEntryRepository,
        DeleteEntryRepository,
        CmsWhereMapper,
        CmsSortMapper,
        NavigationMenuSettingsTransformer
    ]
});
