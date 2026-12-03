import { Result } from "@webiny/feature/api";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import {
    CreateEntryDataFactory,
    UpdateEntryDataFactory
} from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { CreateEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { UpdateEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { DeleteMultipleEntriesRepository } from "@webiny/api-headless-cms/features/contentEntry/DeleteMultipleEntries/index.js";
import { ListEntriesRepository } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { GetLatestRevisionByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import { GetLatestEntriesByIdsRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestEntriesByIds/index.js";
import { CmsWhereMapper } from "@webiny/api-headless-cms/features/whereMapper/abstractions.js";
import { CmsSortMapper } from "@webiny/api-headless-cms/features/sortMapper/abstractions.js";
import { NavigationMenuBuildTransformer } from "~/api/features/Transformers/NavigationMenuBuildTransformer/abstractions.js";
import { MenuBuildRepository as RepositoryAbstraction } from "./abstractions.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NAVIGATION_MENU_BUILD_MODEL_ID, ENTRY_NOT_FOUND_CODE } from "~/api/domain/constants.js";
import { buildKeyRecordId } from "~/api/domain/recordIds.js";
import type {
    NavigationMenuBuild,
    NavigationMenuBuildKey,
    NavigationMenuBuildValues
} from "~/api/domain/NavigationMenuBuild.js";

const PAGE_SIZE = 1000;

class MenuBuildRepositoryImpl implements RepositoryAbstraction.Interface {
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
        private readonly transformer: NavigationMenuBuildTransformer.Interface
    ) {}

    async get(
        key: NavigationMenuBuildKey
    ): Promise<Result<NavigationMenuBuild | null, NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_BUILD_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const entryResult =
                await this.getLatestRevisionRepository.execute<NavigationMenuBuildValues>(
                    modelResult.value,
                    { id: buildKeyRecordId(key) }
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
        keys: NavigationMenuBuildKey[]
    ): Promise<Result<NavigationMenuBuild[], NavigationMenuPersistenceError>> {
        try {
            if (keys.length === 0) {
                return Result.ok([]);
            }

            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_BUILD_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const entriesResult =
                await this.getLatestEntriesByIdsRepository.execute<NavigationMenuBuildValues>(
                    modelResult.value,
                    keys.map(key => buildKeyRecordId(key))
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
    ): Promise<Result<NavigationMenuBuild[], NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_BUILD_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const items: NavigationMenuBuild[] = [];
            let after: string | null | undefined = undefined;
            do {
                const listResult: Awaited<ReturnType<ListEntriesRepository.Interface["execute"]>> =
                    await this.listEntriesRepository.execute<NavigationMenuBuildValues>(
                        modelResult.value,
                        {
                            where: {
                                ...this.whereMapper.map({
                                    fields: modelResult.value.fields,
                                    input: { groupId }
                                }),
                                latest: true
                            },
                            sort: this.sortMapper.map({
                                fields: modelResult.value.fields,
                                input: ["slug_ASC"]
                            }),
                            limit: PAGE_SIZE,
                            after
                        }
                    );
                if (listResult.isFail()) {
                    return Result.fail(NavigationMenuPersistenceError.from(listResult.error));
                }
                const { entries, meta } = listResult.value;
                items.push(
                    ...entries.map(e =>
                        this.transformer.fromStorage(e as CmsEntry<NavigationMenuBuildValues>)
                    )
                );
                after = meta.hasMoreItems ? meta.cursor : null;
            } while (after);

            return Result.ok(items);
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }

    async listBySlug(
        slug: string
    ): Promise<Result<NavigationMenuBuild[], NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_BUILD_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const items: NavigationMenuBuild[] = [];
            let after: string | null | undefined = undefined;
            do {
                const listResult: Awaited<ReturnType<ListEntriesRepository.Interface["execute"]>> =
                    await this.listEntriesRepository.execute<NavigationMenuBuildValues>(
                        modelResult.value,
                        {
                            where: {
                                ...this.whereMapper.map({
                                    fields: modelResult.value.fields,
                                    input: { slug }
                                }),
                                latest: true
                            },
                            sort: this.sortMapper.map({
                                fields: modelResult.value.fields,
                                input: ["groupId_ASC"]
                            }),
                            limit: PAGE_SIZE,
                            after
                        }
                    );
                if (listResult.isFail()) {
                    return Result.fail(NavigationMenuPersistenceError.from(listResult.error));
                }
                const { entries, meta } = listResult.value;
                items.push(
                    ...entries.map(e =>
                        this.transformer.fromStorage(e as CmsEntry<NavigationMenuBuildValues>)
                    )
                );
                after = meta.hasMoreItems ? meta.cursor : null;
            } while (after);

            return Result.ok(items);
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }

    async listPage(
        after: string | undefined,
        limit: number
    ): Promise<Result<RepositoryAbstraction.Page, NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_BUILD_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const listResult = await this.listEntriesRepository.execute<NavigationMenuBuildValues>(
                modelResult.value,
                {
                    where: { latest: true },
                    sort: this.sortMapper.map({
                        fields: modelResult.value.fields,
                        input: ["slug_ASC"]
                    }),
                    limit,
                    after
                }
            );
            if (listResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(listResult.error));
            }

            const { entries, meta } = listResult.value;
            return Result.ok({
                items: entries.map(e => this.transformer.fromStorage(e)),
                cursor: meta.hasMoreItems && meta.cursor ? meta.cursor : undefined
            });
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }

    async save(build: NavigationMenuBuild): Promise<Result<void, NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_BUILD_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const id = buildKeyRecordId(build);
            const values = this.transformer.toStorage(build);

            const entryResult =
                await this.getLatestRevisionRepository.execute<NavigationMenuBuildValues>(
                    modelResult.value,
                    { id }
                );
            if (entryResult.isFail() && entryResult.error.code !== ENTRY_NOT_FOUND_CODE) {
                return Result.fail(NavigationMenuPersistenceError.from(entryResult.error));
            }

            if (entryResult.isFail()) {
                const { entry } =
                    await this.createEntryDataFactory.create<NavigationMenuBuildValues>(
                        modelResult.value,
                        { id, values: values as NavigationMenuBuildValues }
                    );
                const createResult = await this.createEntryRepository.execute(
                    modelResult.value,
                    entry
                );
                if (createResult.isFail()) {
                    return Result.fail(NavigationMenuPersistenceError.from(createResult.error));
                }
                return Result.ok();
            }

            const dataResult = await this.updateEntryDataFactory.create<NavigationMenuBuildValues>(
                modelResult.value,
                { values },
                entryResult.value
            );
            if (dataResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(dataResult.error));
            }
            const updateResult = await this.updateEntryRepository.execute(
                modelResult.value,
                dataResult.value.entry
            );
            if (updateResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(updateResult.error));
            }

            return Result.ok();
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }

    async deleteMany(
        keys: NavigationMenuBuildKey[]
    ): Promise<Result<void, NavigationMenuPersistenceError>> {
        try {
            if (keys.length === 0) {
                return Result.ok();
            }

            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_BUILD_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const deleteResult = await this.deleteMultipleEntriesRepository.execute(
                modelResult.value,
                keys.map(key => buildKeyRecordId(key))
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

export const MenuBuildRepository = RepositoryAbstraction.createImplementation({
    implementation: MenuBuildRepositoryImpl,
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
        NavigationMenuBuildTransformer
    ]
});
