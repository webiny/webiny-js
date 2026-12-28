import { Result } from "@webiny/feature/api";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { CreateEntryDataFactory } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { UpdateEntryDataFactory } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { CreateEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { UpdateEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { GetLatestRevisionByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import { GetLatestEntriesByIdsRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestEntriesByIds/index.js";
import { NavigationMenuGroupOwnerTransformer } from "~/api/features/Transformers/NavigationMenuGroupOwnerTransformer/abstractions.js";
import { GroupOwnerRepository as RepositoryAbstraction } from "./abstractions.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NAVIGATION_MENU_GROUP_OWNER_MODEL_ID } from "~/api/domain/constants.js";
import { ENTRY_NOT_FOUND_CODE } from "~/api/domain/constants.js";
import { GroupOwnerRecordId } from "~/api/domain/GroupOwnerRecordId.js";
import type { NavigationMenuBuildError } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { NavigationMenuGroupOwner } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { NavigationMenuGroupOwnerPatch } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { NavigationMenuGroupOwnerValues } from "~/api/domain/NavigationMenuGroupOwner.js";

class GroupOwnerRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModelRepository: GetModelRepository.Interface,
        private readonly getLatestRevisionRepository: GetLatestRevisionByEntryIdRepository.Interface,
        private readonly getLatestEntriesByIdsRepository: GetLatestEntriesByIdsRepository.Interface,
        private readonly createEntryDataFactory: CreateEntryDataFactory.Interface,
        private readonly createEntryRepository: CreateEntryRepository.Interface,
        private readonly updateEntryDataFactory: UpdateEntryDataFactory.Interface,
        private readonly updateEntryRepository: UpdateEntryRepository.Interface,
        private readonly transformer: NavigationMenuGroupOwnerTransformer.Interface
    ) {}

    async get(
        groupKey: string
    ): Promise<Result<NavigationMenuGroupOwner | null, NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_GROUP_OWNER_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const entryResult =
                await this.getLatestRevisionRepository.execute<NavigationMenuGroupOwnerValues>(
                    modelResult.value,
                    { id: GroupOwnerRecordId.from(groupKey).toString() }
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
        groupKeys: string[]
    ): Promise<Result<NavigationMenuGroupOwner[], NavigationMenuPersistenceError>> {
        try {
            if (groupKeys.length === 0) {
                return Result.ok([]);
            }

            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_GROUP_OWNER_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const recordIds = groupKeys.map(key => GroupOwnerRecordId.from(key).toString());
            const entriesResult =
                await this.getLatestEntriesByIdsRepository.execute<NavigationMenuGroupOwnerValues>(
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

    async update(
        groupKey: string,
        patch: NavigationMenuGroupOwnerPatch,
        expectedOwnerToken?: string
    ): Promise<Result<NavigationMenuGroupOwner | null, NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_GROUP_OWNER_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const id = GroupOwnerRecordId.from(groupKey).toString();
            const entryResult =
                await this.getLatestRevisionRepository.execute<NavigationMenuGroupOwnerValues>(
                    modelResult.value,
                    { id }
                );
            if (entryResult.isFail() && entryResult.error.code !== ENTRY_NOT_FOUND_CODE) {
                return Result.fail(NavigationMenuPersistenceError.from(entryResult.error));
            }

            let stored: NavigationMenuGroupOwner | undefined;
            if (entryResult.isOk()) {
                stored = this.transformer.fromStorage(entryResult.value);
            }

            if (expectedOwnerToken !== undefined && stored?.ownerToken !== expectedOwnerToken) {
                return Result.ok(null);
            }

            const buildErrors: Record<string, NavigationMenuBuildError> = {
                ...stored?.buildErrors
            };
            for (const menuId of Object.keys(patch.buildErrors ?? {})) {
                const buildError = patch.buildErrors?.[menuId];
                if (buildError === null || buildError === undefined) {
                    delete buildErrors[menuId];
                } else {
                    buildErrors[menuId] = buildError;
                }
            }

            const syncErrors: Record<string, NavigationMenuBuildError> = {
                ...stored?.syncErrors
            };
            for (const menuId of Object.keys(patch.syncErrors ?? {})) {
                const syncError = patch.syncErrors?.[menuId];
                if (syncError === null || syncError === undefined) {
                    delete syncErrors[menuId];
                } else {
                    syncErrors[menuId] = syncError;
                }
            }

            let ownerToken = patch.ownerToken;
            if (ownerToken === undefined) {
                ownerToken = stored?.ownerToken;
            }
            let buildTaskId = patch.buildTaskId;
            if (buildTaskId === undefined) {
                buildTaskId = stored?.buildTaskId;
            }
            let heartbeatAt = patch.heartbeatAt;
            if (heartbeatAt === undefined) {
                heartbeatAt = stored?.heartbeatAt;
            }
            let handledRequestId = patch.handledRequestId;
            if (handledRequestId === undefined) {
                handledRequestId = stored?.handledRequestId;
            }
            let stoppedRequestId = patch.stoppedRequestId;
            if (stoppedRequestId === undefined) {
                stoppedRequestId = stored?.stoppedRequestId;
            }

            const values = this.transformer.toStorage({
                groupKey,
                ownerToken,
                buildTaskId,
                heartbeatAt,
                everBuilt: patch.everBuilt ?? stored?.everBuilt ?? false,
                slugConflict: patch.slugConflict ?? stored?.slugConflict ?? false,
                handledRequestId,
                stoppedRequestId,
                deletionsHandledAt: { ...stored?.deletionsHandledAt, ...patch.deletionsHandledAt },
                buildErrors,
                syncHandledAt: { ...stored?.syncHandledAt, ...patch.syncHandledAt },
                syncErrors
            });

            if (!entryResult.isOk()) {
                const createValues = values as NavigationMenuGroupOwnerValues;
                const { entry } =
                    await this.createEntryDataFactory.create<NavigationMenuGroupOwnerValues>(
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
                await this.updateEntryDataFactory.create<NavigationMenuGroupOwnerValues>(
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
}

export const GroupOwnerRepository = RepositoryAbstraction.createImplementation({
    implementation: GroupOwnerRepositoryImpl,
    dependencies: [
        GetModelRepository,
        GetLatestRevisionByEntryIdRepository,
        GetLatestEntriesByIdsRepository,
        CreateEntryDataFactory,
        CreateEntryRepository,
        UpdateEntryDataFactory,
        UpdateEntryRepository,
        NavigationMenuGroupOwnerTransformer
    ]
});
