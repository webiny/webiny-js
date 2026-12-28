import { Result } from "@webiny/feature/api";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { CreateEntryDataFactory } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { UpdateEntryDataFactory } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { CreateEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { UpdateEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { GetLatestRevisionByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import { NavigationMenuGroupRequestTransformer } from "~/api/features/Transformers/NavigationMenuGroupRequestTransformer/abstractions.js";
import { GroupRequestRepository as RepositoryAbstraction } from "./abstractions.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NAVIGATION_MENU_GROUP_REQUEST_MODEL_ID } from "~/api/domain/constants.js";
import { ENTRY_NOT_FOUND_CODE } from "~/api/domain/constants.js";
import { TOUCHED_MENU_TTL_MS } from "~/api/domain/constants.js";
import { GroupRequestRecordId } from "~/api/domain/GroupRequestRecordId.js";
import type { NavigationMenuGroupRequest } from "~/api/domain/NavigationMenuGroupRequest.js";
import type { NavigationMenuGroupRequestPatch } from "~/api/domain/NavigationMenuGroupRequest.js";
import type { NavigationMenuGroupRequestValues } from "~/api/domain/NavigationMenuGroupRequest.js";

class GroupRequestRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly getModelRepository: GetModelRepository.Interface,
        private readonly getLatestRevisionRepository: GetLatestRevisionByEntryIdRepository.Interface,
        private readonly createEntryDataFactory: CreateEntryDataFactory.Interface,
        private readonly createEntryRepository: CreateEntryRepository.Interface,
        private readonly updateEntryDataFactory: UpdateEntryDataFactory.Interface,
        private readonly updateEntryRepository: UpdateEntryRepository.Interface,
        private readonly transformer: NavigationMenuGroupRequestTransformer.Interface
    ) {}

    async get(
        groupKey: string
    ): Promise<Result<NavigationMenuGroupRequest | null, NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_GROUP_REQUEST_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const entryResult =
                await this.getLatestRevisionRepository.execute<NavigationMenuGroupRequestValues>(
                    modelResult.value,
                    { id: GroupRequestRecordId.from(groupKey).toString() }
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

    async update(
        groupKey: string,
        patch: NavigationMenuGroupRequestPatch
    ): Promise<Result<NavigationMenuGroupRequest, NavigationMenuPersistenceError>> {
        try {
            const modelResult = await this.getModelRepository.execute(
                NAVIGATION_MENU_GROUP_REQUEST_MODEL_ID
            );
            if (modelResult.isFail()) {
                return Result.fail(NavigationMenuPersistenceError.from(modelResult.error));
            }

            const id = GroupRequestRecordId.from(groupKey).toString();
            const entryResult =
                await this.getLatestRevisionRepository.execute<NavigationMenuGroupRequestValues>(
                    modelResult.value,
                    { id }
                );
            if (entryResult.isFail() && entryResult.error.code !== ENTRY_NOT_FOUND_CODE) {
                return Result.fail(NavigationMenuPersistenceError.from(entryResult.error));
            }

            let stored: NavigationMenuGroupRequest | undefined;
            if (entryResult.isOk()) {
                stored = this.transformer.fromStorage(entryResult.value);
            }
            // Touched menus only cover list lag: entries older than the TTL are dropped.
            const touchedSince = Date.now() - TOUCHED_MENU_TTL_MS;
            const mergedTouched = { ...stored?.touchedMenuIds, ...patch.touchedMenuIds };
            const freshTouched = Object.entries(mergedTouched).filter(
                ([, at]) => Date.parse(at) >= touchedSince
            );
            const touchedMenuIds = Object.fromEntries(freshTouched);
            const values = this.transformer.toStorage({
                groupKey,
                requestId: patch.requestId ?? stored?.requestId ?? "",
                deletedMenuIds: { ...stored?.deletedMenuIds, ...patch.deletedMenuIds },
                touchedMenuIds,
                syncRequestedAt: { ...stored?.syncRequestedAt, ...patch.syncRequestedAt },
                syncSuggestedAt: { ...stored?.syncSuggestedAt, ...patch.syncSuggestedAt }
            });

            if (!entryResult.isOk()) {
                const createValues = values as NavigationMenuGroupRequestValues;
                const { entry } =
                    await this.createEntryDataFactory.create<NavigationMenuGroupRequestValues>(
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
                await this.updateEntryDataFactory.create<NavigationMenuGroupRequestValues>(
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

export const GroupRequestRepository = RepositoryAbstraction.createImplementation({
    implementation: GroupRequestRepositoryImpl,
    dependencies: [
        GetModelRepository,
        GetLatestRevisionByEntryIdRepository,
        CreateEntryDataFactory,
        CreateEntryRepository,
        UpdateEntryDataFactory,
        UpdateEntryRepository,
        NavigationMenuGroupRequestTransformer
    ]
});
