import { Result } from "@webiny/feature/api";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { CreateEntryDataFactory } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { UpdateEntryDataFactory } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { CreateEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { UpdateEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { DeleteEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { ListEntriesRepository } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { GetLatestEntriesByIdsRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestEntriesByIds/index.js";
import { CmsSortMapper } from "@webiny/api-headless-cms/features/sortMapper/abstractions.js";
import { GetLatestRevisionByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import { CmsWhereMapper } from "@webiny/api-headless-cms/features/whereMapper/abstractions.js";
import { NavigationMenuGroupTransformer } from "~/api/features/Transformers/NavigationMenuGroupTransformer/abstractions.js";
import { MenuGroupRepository as RepositoryAbstraction } from "./abstractions.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NAVIGATION_MENU_GROUP_MODEL_ID } from "~/api/domain/constants.js";
import { ENTRY_NOT_FOUND_CODE } from "~/api/domain/constants.js";
import { GroupRecordId } from "~/api/domain/GroupRecordId.js";
import type { NavigationMenuGroup } from "~/api/domain/NavigationMenuGroup.js";
import type { NavigationMenuGroupCreateInput } from "~/api/domain/NavigationMenuGroup.js";
import type { NavigationMenuGroupPatch } from "~/api/domain/NavigationMenuGroup.js";
import type { NavigationMenuGroupValues } from "~/api/domain/NavigationMenuGroup.js";

class MenuGroupRepositoryImpl implements RepositoryAbstraction.Interface {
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
        private readonly transformer: NavigationMenuGroupTransformer.Interface
    ) {}

    async get(
        groupId: string
    ): Promise<Result<NavigationMenuGroup | null, NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_GROUP_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const entryResult =
                await this.getLatestRevisionRepository.execute<NavigationMenuGroupValues>(
                    modelResult.value,
                    { id: GroupRecordId.from(groupId).toString() }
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

    async findBySlug(
        slug: string
    ): Promise<Result<NavigationMenuGroup | null, NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_GROUP_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const listResult = await this.listEntriesRepository.execute<NavigationMenuGroupValues>(
                modelResult.value,
                {
                    where: {
                        ...this.whereMapper.map({
                            fields: modelResult.value.fields,
                            input: { slug }
                        }),
                        latest: true
                    },
                    limit: 1
                }
            );
            if (listResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(listResult.error));
            }

            const [entry] = listResult.value.entries;
            return Result.ok(entry ? this.transformer.fromStorage(entry) : null);
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
    }

    async listByGroupIds(
        groupIds: string[]
    ): Promise<Result<NavigationMenuGroup[], NavigationMenuPersistenceError>> {
        try {
            if (groupIds.length === 0) {
                return Result.ok([]);
            }

            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_GROUP_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const listResult = await this.listEntriesRepository.execute<NavigationMenuGroupValues>(
                modelResult.value,
                {
                    where: {
                        ...this.whereMapper.map({
                            fields: modelResult.value.fields,
                            input: { groupId_in: groupIds }
                        }),
                        latest: true
                    },
                    limit: groupIds.length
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

    async getMany(
        groupIds: string[]
    ): Promise<Result<NavigationMenuGroup[], NavigationMenuPersistenceError>> {
        try {
            if (groupIds.length === 0) {
                return Result.ok([]);
            }

            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_GROUP_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const recordIds = groupIds.map(groupId => GroupRecordId.from(groupId).toString());
            const entriesResult =
                await this.getLatestEntriesByIdsRepository.execute<NavigationMenuGroupValues>(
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

    async listPage(
        after: string | undefined,
        limit: number
    ): Promise<Result<RepositoryAbstraction.Page, NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_GROUP_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const listResult = await this.listEntriesRepository.execute<NavigationMenuGroupValues>(
                modelResult.value,
                {
                    where: { latest: true },
                    sort: this.sortMapper.map({
                        fields: modelResult.value.fields,
                        input: ["groupId_ASC"]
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

    async create(
        group: NavigationMenuGroupCreateInput
    ): Promise<Result<NavigationMenuGroup, NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_GROUP_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const storageValues = this.transformer.toStorage(group);
            const values = storageValues as NavigationMenuGroupValues;
            const { entry } = await this.createEntryDataFactory.create<NavigationMenuGroupValues>(
                modelResult.value,
                { id: GroupRecordId.from(group.groupId).toString(), values }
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

    async updateSlug(
        groupId: string,
        slug: string
    ): Promise<Result<NavigationMenuGroup, RepositoryAbstraction.Error>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_GROUP_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const entryResult =
                await this.getLatestRevisionRepository.execute<NavigationMenuGroupValues>(
                    modelResult.value,
                    { id: GroupRecordId.from(groupId).toString() }
                );
            if (entryResult.isFail()) {
                if (entryResult.error.code === ENTRY_NOT_FOUND_CODE) {
                    return Result.fail(new NavigationMenuNotFoundError(groupId));
                }
                return Result.fail(NavigationMenuPersistenceError.from(entryResult.error));
            }

            const dataResult = await this.updateEntryDataFactory.create<NavigationMenuGroupValues>(
                modelResult.value,
                { values: this.transformer.toStorage({ slug }) },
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

    async update(
        groupId: string,
        patch: NavigationMenuGroupPatch
    ): Promise<Result<NavigationMenuGroup, RepositoryAbstraction.Error>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_GROUP_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const entryResult =
                await this.getLatestRevisionRepository.execute<NavigationMenuGroupValues>(
                    modelResult.value,
                    { id: GroupRecordId.from(groupId).toString() }
                );
            if (entryResult.isFail()) {
                if (entryResult.error.code === ENTRY_NOT_FOUND_CODE) {
                    return Result.fail(new NavigationMenuNotFoundError(groupId));
                }
                return Result.fail(NavigationMenuPersistenceError.from(entryResult.error));
            }

            const dataResult = await this.updateEntryDataFactory.create<NavigationMenuGroupValues>(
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

    async delete(groupId: string): Promise<Result<void, RepositoryAbstraction.Error>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_GROUP_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const entryResult =
                await this.getLatestRevisionRepository.execute<NavigationMenuGroupValues>(
                    modelResult.value,
                    { id: GroupRecordId.from(groupId).toString() }
                );
            if (entryResult.isFail()) {
                // Already deleted: deleting is idempotent so a half-done menu delete can be retried.
                if (entryResult.error.code === ENTRY_NOT_FOUND_CODE) {
                    return Result.ok();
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

export const MenuGroupRepository = RepositoryAbstraction.createImplementation({
    implementation: MenuGroupRepositoryImpl,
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
        NavigationMenuGroupTransformer
    ]
});
