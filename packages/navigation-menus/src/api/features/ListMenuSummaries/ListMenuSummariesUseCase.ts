import { Result } from "@webiny/feature/api";
import { ListMenuSummariesUseCase as UseCaseAbstraction } from "./abstractions.js";
import type { MenuSummaryBuild } from "./abstractions.js";
import type { NavigationMenuSummary } from "./abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { ListMenusRepository } from "~/api/features/ListMenus/abstractions/index.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { SyncStateRepository } from "~/api/features/SyncStates/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { StoredMenuReader } from "~/api/domain/StoredMenuReader.js";
import { MAX_MENU_SUMMARIES } from "~/api/domain/constants.js";
import { BuildRecordId } from "~/api/domain/BuildRecordId.js";
import { GroupOwnerLiveness } from "~/api/domain/GroupOwnerLiveness.js";
import { NodeIssueCounts } from "~/api/domain/NodeIssueCounts.js";
import { MenuAttention } from "~/api/domain/MenuAttention.js";
import { TranslationFlags } from "~/api/domain/TranslationFlags.js";
import { MenuGroupRoot } from "~/api/domain/MenuGroupRoot.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuBuild } from "~/api/domain/NavigationMenuBuild.js";
import type { NavigationMenuBuildKey } from "~/api/domain/NavigationMenuBuild.js";
import type { NavigationMenuBuildError } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSyncState } from "~/api/domain/NavigationMenuSyncState.js";
import type { NavigationMenuGroup } from "~/api/domain/NavigationMenuGroup.js";
import type { NavigationMenuGroupOwner } from "~/api/domain/NavigationMenuGroupOwner.js";

class ListMenuSummariesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly listMenus: ListMenusRepository.Interface,
        private readonly settingsRecords: MenuSettingsRecordRepository.Interface,
        private readonly syncStates: SyncStateRepository.Interface,
        private readonly groups: MenuGroupRepository.Interface,
        private readonly owners: GroupOwnerRepository.Interface,
        private readonly builds: MenuBuildRepository.Interface,
        private readonly buildTaskStatus: BuildTaskStatus.Interface,
        private readonly logger: Logger.Interface
    ) {}

    async execute(): Promise<Result<UseCaseAbstraction.Output, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canRead("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const listResult = await this.listMenus.execute({ limit: MAX_MENU_SUMMARIES });
        if (listResult.isFail()) {
            return Result.fail(listResult.error);
        }
        const { items, meta } = listResult.value;
        if (items.length === 0) {
            return Result.ok({ items: [], truncated: meta.hasMoreItems });
        }

        const menuIds = items.map(item => item.menu.menuId);
        const [recordsResult, statesResult] = await Promise.all([
            this.settingsRecords.getMany(menuIds),
            this.syncStates.getMany(menuIds)
        ]);
        if (recordsResult.isFail()) {
            return Result.fail(recordsResult.error);
        }
        if (statesResult.isFail()) {
            return Result.fail(statesResult.error);
        }
        const recordsByMenuIdEntries = recordsResult.value.map(
            (record): [string, NavigationMenuSettingsRecord] => [record.menuId, record]
        );
        const recordsByMenuId = new Map(recordsByMenuIdEntries);
        const statesByMenuIdEntries = statesResult.value.map(
            (state): [string, NavigationMenuSyncState] => [state.menuId, state]
        );
        const statesByMenuId = new Map(statesByMenuIdEntries);

        // Only language copies have translation flags to count.
        const listedMenus = items.map(item => item.menu);
        const storedCopies = listedMenus.filter(menu => !!recordsByMenuId.get(menu.menuId)?.source);
        const copiesResult = StoredMenuReader.toMenus(storedCopies);
        if (copiesResult.isFail()) {
            return Result.fail(copiesResult.error);
        }
        const copyEntries = copiesResult.value.map((copy): [string, NavigationMenu] => [
            copy.menuId,
            copy
        ]);
        const copiesById = new Map(copyEntries);

        const recordGroupIds = recordsResult.value.map(record => record.groupId);
        const groupIds = [...new Set(recordGroupIds)];
        const [groupsResult, ownersResult] = await Promise.all([
            this.groups.getMany(groupIds),
            this.owners.getMany(groupIds)
        ]);
        if (groupsResult.isFail()) {
            return Result.fail(groupsResult.error);
        }
        if (ownersResult.isFail()) {
            return Result.fail(ownersResult.error);
        }
        const groupsByIdEntries = groupsResult.value.map((group): [string, NavigationMenuGroup] => [
            group.groupId,
            group
        ]);
        const groupsById = new Map(groupsByIdEntries);
        const ownersByGroupIdEntries = ownersResult.value.map(
            (owner): [string, NavigationMenuGroupOwner] => [owner.groupKey, owner]
        );
        const ownersByGroupId = new Map(ownersByGroupIdEntries);

        const membersByGroupId = new Map<string, string[]>();
        for (const record of recordsResult.value) {
            const members = membersByGroupId.get(record.groupId) ?? [];
            members.push(record.menuId);
            membersByGroupId.set(record.groupId, members);
        }

        // One task read, only when a listed group is duplicating.
        const duplicatingTaskIds = groupsResult.value.flatMap(group =>
            group.duplicating && group.duplicateTaskId ? [group.duplicateTaskId] : []
        );
        const duplicateTaskIds = [...new Set(duplicatingTaskIds)];
        let activeResult: Result<Set<string>, Error> = Result.ok(new Set<string>());
        if (duplicateTaskIds.length > 0) {
            activeResult = await this.buildTaskStatus.listActive(duplicateTaskIds);
        }
        if (activeResult.isFail()) {
            this.logger.error(
                { error: activeResult.error, taskIds: duplicateTaskIds },
                "Could not read the duplicate tasks; duplicates show as running."
            );
        }

        const buildKeys = new Map<string, NavigationMenuBuildKey>();
        for (const { menu } of items) {
            const record = recordsByMenuId.get(menu.menuId);
            const group = record ? groupsById.get(record.groupId) : undefined;
            if (group) {
                const key: NavigationMenuBuildKey = { slug: group.slug, language: menu.language };
                const recordId = BuildRecordId.from(key).toString();
                buildKeys.set(recordId, key);
            }
        }
        const buildsResult = await this.builds.getMany([...buildKeys.values()]);
        if (buildsResult.isFail()) {
            return Result.fail(buildsResult.error);
        }
        const buildEntries = buildsResult.value.map((build): [string, NavigationMenuBuild] => [
            BuildRecordId.from(build).toString(),
            build
        ]);
        const buildsByRecordId = new Map(buildEntries);

        const now = new Date();
        const summaries = items.map(({ menu, publishedRevisionId }): NavigationMenuSummary => {
            const record = recordsByMenuId.get(menu.menuId);
            const group = record ? groupsById.get(record.groupId) : undefined;
            const owner = group ? ownersByGroupId.get(group.groupId) : undefined;
            const members = group ? (membersByGroupId.get(group.groupId) ?? []) : [];
            const isRoot = MenuGroupRoot.isRoot(group, menu.menuId);

            let storedBuild: NavigationMenuBuild | undefined;
            if (group) {
                const groupBuildKey: NavigationMenuBuildKey = {
                    slug: group.slug,
                    language: menu.language
                };
                const groupBuildRecordId = BuildRecordId.from(groupBuildKey).toString();
                storedBuild = buildsByRecordId.get(groupBuildRecordId);
            }
            const ownBuild = storedBuild && storedBuild.menuId === menu.menuId ? storedBuild : null;

            let failedLanguages = 0;
            if (owner) {
                failedLanguages = members.filter(memberId =>
                    Object.hasOwn(owner.buildErrors, memberId)
                ).length;
            }
            const build: MenuSummaryBuild = {
                building: GroupOwnerLiveness.isHeartbeatFresh(owner, now),
                failedLanguages,
                languages: members.length
            };
            if (ownBuild) {
                build.builtAt = ownBuild.builtAt;
            }
            let buildError: NavigationMenuBuildError | undefined;
            if (owner && Object.hasOwn(owner.buildErrors, menu.menuId)) {
                buildError = owner.buildErrors[menu.menuId];
            }
            if (buildError) {
                build.error = buildError;
            }
            let syncError: NavigationMenuBuildError | undefined;
            if (owner && Object.hasOwn(owner.syncErrors, menu.menuId)) {
                syncError = owner.syncErrors[menu.menuId];
            }

            const issues = NodeIssueCounts.count(ownBuild ? ownBuild.nodeIssues : {});
            const copy = copiesById.get(menu.menuId);
            const translation = copy ? TranslationFlags.count(copy.tree) : undefined;
            const slugConflict = owner?.slugConflict ?? false;
            const systemSavedOn = statesByMenuId.get(menu.menuId)?.systemSavedOn;

            const summary: NavigationMenuSummary = {
                menuId: menu.menuId,
                title: menu.title,
                status: menu.status,
                version: menu.version,
                savedOn: menu.savedOn,
                savedBy: menu.savedBy,
                modifiedBySync: !!systemSavedOn && systemSavedOn === menu.savedOn,
                groupId: group ? group.groupId : "",
                slug: group ? group.slug : "",
                isRoot,
                rootMenuId: group ? group.rootMenuId : null,
                copyCount: isRoot ? Math.max(members.length - 1, 0) : 0,
                publishedRevisionId,
                changesPending: publishedRevisionId !== null && menu.status !== "published",
                slugConflict,
                duplicating: group?.duplicating ?? false,
                build,
                issues,
                needsAttention: MenuAttention.isNeeded({
                    slugConflict,
                    buildError: !!buildError,
                    syncError: !!syncError,
                    issues,
                    missingTranslation: translation?.missingTranslation ?? 0
                })
            };
            if (menu.language) {
                summary.language = menu.language;
            }
            if (record?.syncMode) {
                summary.syncMode = record.syncMode;
            }
            if (group?.duplicating) {
                const created = members.length;
                let total = 0;
                if (group.duplicateOf) {
                    total = membersByGroupId.get(group.duplicateOf)?.length ?? 0;
                }
                // The source group may not be in the listed set.
                summary.duplicate = {
                    created,
                    total: Math.max(total, created),
                    // A failed task read keeps a live duplicate from showing as stopped.
                    running:
                        !!group.duplicateTaskId &&
                        (activeResult.isFail() || activeResult.value.has(group.duplicateTaskId))
                };
            }
            if (translation) {
                summary.translation = translation;
            }
            if (syncError) {
                summary.syncError = syncError;
            }
            return summary;
        });

        return Result.ok({ items: summaries, truncated: meta.hasMoreItems });
    }
}

export const ListMenuSummariesUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListMenuSummariesUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        ListMenusRepository,
        MenuSettingsRecordRepository,
        SyncStateRepository,
        MenuGroupRepository,
        GroupOwnerRepository,
        MenuBuildRepository,
        BuildTaskStatus,
        Logger
    ]
});
