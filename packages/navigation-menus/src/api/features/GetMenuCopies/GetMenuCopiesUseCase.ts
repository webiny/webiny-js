import { Result } from "@webiny/feature/api";
import { GetMenuCopiesUseCase as UseCaseAbstraction } from "./abstractions.js";
import type { MenuCopiesRoot } from "./abstractions.js";
import type { MenuCopyStatus } from "./abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { GroupMembersRepository } from "~/api/features/GroupMembers/abstractions.js";
import { ListLatestMenusRepository } from "~/api/features/ListLatestMenus/abstractions.js";
import { ListPublishedMenusRepository } from "~/api/features/ListPublishedMenus/abstractions.js";
import { SyncStateRepository } from "~/api/features/SyncStates/abstractions.js";
import { GroupRequestRepository } from "~/api/features/GroupRequests/abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { StoredMenuReader } from "~/api/domain/StoredMenuReader.js";
import { MenuTree } from "~/api/domain/MenuTree.js";
import { MenuTreeHash } from "~/api/domain/MenuTreeHash.js";
import { CopyPublish } from "~/api/domain/CopyPublish.js";
import { TranslationFlags } from "~/api/domain/TranslationFlags.js";
import { DEFAULT_SYNC_MODE } from "~/api/domain/defaultSyncMode.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { StoredNavigationMenu } from "~/api/domain/StoredNavigationMenu.js";
import type { NavigationMenuSyncState } from "~/api/domain/NavigationMenuSyncState.js";

class GetMenuCopiesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly groups: MenuGroupRepository.Interface,
        private readonly groupMembers: GroupMembersRepository.Interface,
        private readonly listLatestMenus: ListLatestMenusRepository.Interface,
        private readonly listPublishedMenus: ListPublishedMenusRepository.Interface,
        private readonly syncStates: SyncStateRepository.Interface,
        private readonly requests: GroupRequestRepository.Interface,
        private readonly owners: GroupOwnerRepository.Interface
    ) {}

    async execute(
        menuId: string
    ): Promise<Result<UseCaseAbstraction.Output, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canRead("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const recordResult = await this.settingsRecords.get(menuId);
        if (recordResult.isFail()) {
            return Result.fail(recordResult.error);
        }
        if (!recordResult.value) {
            return Result.fail(new NavigationMenuNotFoundError(menuId));
        }

        const groupResult = await this.groups.get(recordResult.value.groupId);
        if (groupResult.isFail()) {
            return Result.fail(groupResult.error);
        }
        const group = groupResult.value;
        if (!group) {
            return Result.fail(
                NavigationMenuPersistenceError.groupMissing(recordResult.value.groupId, menuId)
            );
        }

        const membersResult = await this.groupMembers.execute(group.groupId);
        if (membersResult.isFail()) {
            return Result.fail(membersResult.error);
        }
        const records = membersResult.value;
        const copyRecords = records.filter(record => !!record.source);
        const menuIds = records.map(record => record.menuId);
        const copyMenuIds = copyRecords.map(record => record.menuId);

        const [latestResult, publishedResult, statesResult, requestResult, ownerResult] =
            await Promise.all([
                this.listLatestMenus.execute(menuIds),
                this.listPublishedMenus.execute(menuIds),
                this.syncStates.getMany(copyMenuIds),
                this.requests.get(group.groupId),
                this.owners.get(group.groupId)
            ]);
        if (latestResult.isFail()) {
            return Result.fail(latestResult.error);
        }
        if (publishedResult.isFail()) {
            return Result.fail(publishedResult.error);
        }
        if (statesResult.isFail()) {
            return Result.fail(statesResult.error);
        }
        if (requestResult.isFail()) {
            return Result.fail(requestResult.error);
        }
        if (ownerResult.isFail()) {
            return Result.fail(ownerResult.error);
        }
        const request = requestResult.value;
        const owner = ownerResult.value;

        // The copies' trees are counted; of the root's latest revision no tree is needed.
        const copyIds = new Set(copyMenuIds);
        const storedCopies = latestResult.value.filter(item => copyIds.has(item.menuId));
        const latestCopiesResult = StoredMenuReader.toMenus(storedCopies);
        if (latestCopiesResult.isFail()) {
            return Result.fail(latestCopiesResult.error);
        }
        const latestByIdEntries = latestCopiesResult.value.map((item): [string, NavigationMenu] => [
            item.menuId,
            item
        ]);
        const latestById = new Map(latestByIdEntries);
        const publishedByIdEntries = publishedResult.value.map(
            (item): [string, StoredNavigationMenu] => [item.menuId, item]
        );
        const publishedById = new Map(publishedByIdEntries);
        const statesByIdEntries = statesResult.value.map(
            (item): [string, NavigationMenuSyncState] => [item.menuId, item]
        );
        const statesById = new Map(statesByIdEntries);

        const rootLatest = latestResult.value.find(item => item.menuId === group.rootMenuId);
        if (!rootLatest) {
            return Result.fail(
                NavigationMenuPersistenceError.from(
                    new Error(
                        `Root "${group.rootMenuId}" of navigation menu group "${group.groupId}" has no latest revision.`
                    )
                )
            );
        }
        const root: MenuCopiesRoot = {
            menuId: rootLatest.menuId,
            title: rootLatest.title,
            status: rootLatest.status
        };
        if (rootLatest.language) {
            root.language = rootLatest.language;
        }

        const rootPublished = publishedById.get(group.rootMenuId);
        let rootSourceHash: string | null = null;
        if (rootPublished) {
            const rootMenuResult = StoredMenuReader.toMenu(rootPublished);
            if (rootMenuResult.isFail()) {
                return Result.fail(rootMenuResult.error);
            }
            const rootSourceTree = MenuTree.toSourceTree(rootMenuResult.value.tree);
            rootSourceHash = MenuTreeHash.from(rootSourceTree).toString();
        }

        const copies: MenuCopyStatus[] = [];
        for (const record of copyRecords) {
            const latest = latestById.get(record.menuId);
            if (!latest) {
                continue;
            }
            const published = publishedById.get(record.menuId) ?? null;
            const state = statesById.get(record.menuId) ?? null;
            const menuId = record.menuId;
            let handledAt = "";
            if (owner && Object.hasOwn(owner.syncHandledAt, menuId)) {
                handledAt = owner.syncHandledAt[menuId];
            }
            let requestedAt: string | undefined;
            if (request && Object.hasOwn(request.syncRequestedAt, menuId)) {
                requestedAt = request.syncRequestedAt[menuId];
            }
            let suggestedAt: string | undefined;
            if (request && Object.hasOwn(request.syncSuggestedAt, menuId)) {
                suggestedAt = request.syncSuggestedAt[menuId];
            }
            const lastSyncedHash = state?.lastSyncedSourceHash ?? record.clonedSourceHash;

            const copy: MenuCopyStatus = {
                menuId: record.menuId,
                title: latest.title,
                status: latest.status,
                syncMode: record.syncMode ?? DEFAULT_SYNC_MODE,
                sourceHasChanges: rootSourceHash !== null && rootSourceHash !== lastSyncedHash,
                syncPending: !!requestedAt && requestedAt > handledAt,
                syncRecommended: !!suggestedAt && suggestedAt > handledAt,
                publishPending: CopyPublish.isPending(latest, published, state),
                flags: TranslationFlags.count(latest.tree)
            };
            if (latest.language) {
                copy.language = latest.language;
            }
            if (owner && Object.hasOwn(owner.syncErrors, menuId)) {
                copy.syncError = owner.syncErrors[menuId];
            }
            copies.push(copy);
        }

        return Result.ok({ rootMenuId: group.rootMenuId, root, copies });
    }
}

export const GetMenuCopiesUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetMenuCopiesUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        MenuSettingsRecordRepository,
        MenuGroupRepository,
        GroupMembersRepository,
        ListLatestMenusRepository,
        ListPublishedMenusRepository,
        SyncStateRepository,
        GroupRequestRepository,
        GroupOwnerRepository
    ]
});
