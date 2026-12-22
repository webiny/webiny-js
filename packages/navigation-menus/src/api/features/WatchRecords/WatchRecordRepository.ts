import { Result } from "@webiny/feature/api";
import { forEachWithConcurrency } from "@webiny/utils";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { CreateEntryDataFactory } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { UpdateEntryDataFactory } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { CreateEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { UpdateEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { GetLatestRevisionByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import { GetLatestEntriesByIdsRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestEntriesByIds/index.js";
import { NavigationMenuWatchTransformer } from "~/api/features/Transformers/NavigationMenuWatchTransformer/abstractions.js";
import { WatchRecordRepository as RepositoryAbstraction } from "./abstractions.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NAVIGATION_MENU_WATCH_MODEL_ID } from "~/api/domain/constants.js";
import { ENTRY_NOT_FOUND_CODE } from "~/api/domain/constants.js";
import { WatchRecordId } from "~/api/domain/WatchRecordId.js";
import type { NavigationMenuWatch } from "~/api/domain/NavigationMenuWatch.js";
import type { NavigationMenuWatchValues } from "~/api/domain/NavigationMenuWatch.js";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";

const WRITE_CONCURRENCY = 5;

class WatchRecordRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModelRepository: GetModelRepository.Interface,
        private readonly getLatestRevisionRepository: GetLatestRevisionByEntryIdRepository.Interface,
        private readonly getLatestEntriesByIdsRepository: GetLatestEntriesByIdsRepository.Interface,
        private readonly createEntryDataFactory: CreateEntryDataFactory.Interface,
        private readonly createEntryRepository: CreateEntryRepository.Interface,
        private readonly updateEntryDataFactory: UpdateEntryDataFactory.Interface,
        private readonly updateEntryRepository: UpdateEntryRepository.Interface,
        private readonly transformer: NavigationMenuWatchTransformer.Interface
    ) {}

    async listGroupKeys(
        watchIds: string[]
    ): Promise<Result<string[], NavigationMenuPersistenceError>> {
        const recordsResult = await this.getWatchIdRecords(watchIds);
        if (recordsResult.isFail()) {
            return Result.fail(recordsResult.error);
        }

        const groupKeys = recordsResult.value.flatMap(record => record.values);

        return Result.ok([...new Set(groupKeys)]);
    }

    async listNaming(
        groupKey: string,
        watchIds: string[]
    ): Promise<Result<string[], NavigationMenuPersistenceError>> {
        const recordsResult = await this.getWatchIdRecords(watchIds);
        if (recordsResult.isFail()) {
            return Result.fail(recordsResult.error);
        }

        const naming = recordsResult.value.filter(record => record.values.includes(groupKey));

        return Result.ok(naming.map(record => record.key));
    }

    async getWatchedIds(
        groupKey: string
    ): Promise<Result<string[], NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_WATCH_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const id = WatchRecordId.forGroup(groupKey).toString();
            const entryResult = await this.read(modelResult.value, id);
            if (entryResult.isFail()) {
                return Result.fail(entryResult.error);
            }
            if (!entryResult.value) {
                return Result.ok([]);
            }

            const record = this.transformer.fromStorage(entryResult.value);

            return Result.ok(record.values);
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }

    async saveWatchedIds(
        groupKey: string,
        watchIds: string[]
    ): Promise<Result<void, NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_WATCH_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const id = WatchRecordId.forGroup(groupKey).toString();
            const entryResult = await this.read(modelResult.value, id);
            if (entryResult.isFail()) {
                return Result.fail(entryResult.error);
            }

            return await this.write(modelResult.value, id, entryResult.value, {
                key: groupKey,
                values: watchIds
            });
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }

    async addGroup(
        groupKey: string,
        watchIds: string[]
    ): Promise<Result<void, NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_WATCH_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }
            const model = modelResult.value;

            let failure: NavigationMenuPersistenceError | null = null;
            const uniqueWatchIds = [...new Set(watchIds)];
            await forEachWithConcurrency(uniqueWatchIds, WRITE_CONCURRENCY, async watchId => {
                try {
                    const id = WatchRecordId.forWatchId(watchId).toString();
                    const entryResult = await this.read(model, id);
                    if (entryResult.isFail()) {
                        failure ??= entryResult.error;
                        return;
                    }

                    const stored = entryResult.value;
                    let groupKeys: string[] = [];
                    if (stored) {
                        groupKeys = this.transformer.fromStorage(stored).values;
                    }
                    if (groupKeys.includes(groupKey)) {
                        return;
                    }

                    const written = await this.write(model, id, stored, {
                        key: watchId,
                        values: [...groupKeys, groupKey]
                    });
                    if (written.isFail()) {
                        failure ??= written.error;
                    }
                } catch (error) {
                    failure ??= NavigationMenuPersistenceError.from(error);
                }
            });
            if (failure) {
                return Result.fail(failure);
            }

            return Result.ok();
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }

    async removeGroup(
        groupKey: string,
        watchIds: string[]
    ): Promise<Result<void, NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_WATCH_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }
            const model = modelResult.value;

            let failure: NavigationMenuPersistenceError | null = null;
            const uniqueWatchIds = [...new Set(watchIds)];
            await forEachWithConcurrency(uniqueWatchIds, WRITE_CONCURRENCY, async watchId => {
                try {
                    const id = WatchRecordId.forWatchId(watchId).toString();
                    const entryResult = await this.read(model, id);
                    if (entryResult.isFail()) {
                        failure ??= entryResult.error;
                        return;
                    }

                    const stored = entryResult.value;
                    if (!stored) {
                        return;
                    }
                    const groupKeys = this.transformer.fromStorage(stored).values;
                    if (!groupKeys.includes(groupKey)) {
                        return;
                    }

                    const written = await this.write(model, id, stored, {
                        key: watchId,
                        values: groupKeys.filter(key => key !== groupKey)
                    });
                    if (written.isFail()) {
                        failure ??= written.error;
                    }
                } catch (error) {
                    failure ??= NavigationMenuPersistenceError.from(error);
                }
            });
            if (failure) {
                return Result.fail(failure);
            }

            return Result.ok();
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }

    private async getWatchIdRecords(
        watchIds: string[]
    ): Promise<Result<NavigationMenuWatch[], NavigationMenuPersistenceError>> {
        try {
            if (watchIds.length === 0) {
                return Result.ok([]);
            }

            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_WATCH_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const recordIds = [...new Set(watchIds)].map(watchId =>
                WatchRecordId.forWatchId(watchId).toString()
            );
            const entriesResult =
                await this.getLatestEntriesByIdsRepository.execute<NavigationMenuWatchValues>(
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

    /** `null` when there is no record. */
    private async read(
        model: CmsModel,
        id: string
    ): Promise<Result<CmsEntry<NavigationMenuWatchValues> | null, NavigationMenuPersistenceError>> {
        const entryResult =
            await this.getLatestRevisionRepository.execute<NavigationMenuWatchValues>(model, {
                id
            });
        if (entryResult.isFail()) {
            if (entryResult.error.code === ENTRY_NOT_FOUND_CODE) {
                return Result.ok(null);
            }
            return Result.fail(NavigationMenuPersistenceError.from(entryResult.error));
        }

        return Result.ok(entryResult.value);
    }

    private async write(
        model: CmsModel,
        id: string,
        stored: CmsEntry<NavigationMenuWatchValues> | null,
        record: NavigationMenuWatch
    ): Promise<Result<void, NavigationMenuPersistenceError>> {
        const values = this.transformer.toStorage(record);

        if (!stored) {
            const { entry } = await this.createEntryDataFactory.create<NavigationMenuWatchValues>(
                model,
                {
                    id,
                    values
                }
            );
            const createResult = await this.createEntryRepository.execute(model, entry);
            if (createResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(createResult.error));
            }
            return Result.ok();
        }

        const dataResult = await this.updateEntryDataFactory.create<NavigationMenuWatchValues>(
            model,
            { values },
            stored
        );
        if (dataResult.isFail()) {
            return Result.fail(NavigationMenuPersistenceError.from(dataResult.error));
        }
        const { entry } = dataResult.value;
        const updateResult = await this.updateEntryRepository.execute(model, entry);
        if (updateResult.isFail()) {
            return Result.fail(NavigationMenuPersistenceError.from(updateResult.error));
        }

        return Result.ok();
    }
}

export const WatchRecordRepository = RepositoryAbstraction.createImplementation({
    implementation: WatchRecordRepositoryImpl,
    dependencies: [
        GetModelRepository,
        GetLatestRevisionByEntryIdRepository,
        GetLatestEntriesByIdsRepository,
        CreateEntryDataFactory,
        CreateEntryRepository,
        UpdateEntryDataFactory,
        UpdateEntryRepository,
        NavigationMenuWatchTransformer
    ]
});
