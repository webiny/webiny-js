import "@webiny/background-tasks/api/types.js";
import { TaskDefinition } from "@webiny/api-core/exports/api/tasks.js";
import { TaskHandler } from "@webiny/api-core/exports/api/tasks.js";
import { NotifyRecordChangeUseCase } from "@webiny/api-core/features/websockets/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { GroupRequestRepository } from "~/api/features/GroupRequests/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { GroupMembersRepository } from "~/api/features/GroupMembers/abstractions.js";
import { SyncGroupCopies } from "~/api/features/SyncGroupCopies/abstractions.js";
import { ListPublishedMenusRepository } from "~/api/features/ListPublishedMenus/abstractions.js";
import { ListLatestMenusRepository } from "~/api/features/ListLatestMenus/abstractions.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import { SyncStateRepository } from "~/api/features/SyncStates/abstractions.js";
import { GetNavigationSettingsRepository } from "~/api/features/GetNavigationSettings/abstractions/index.js";
import { MenuBuilder } from "~/api/features/MenuBuilder/abstractions.js";
import { BuildFingerprint } from "~/api/features/BuildFingerprint/abstractions.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import { GroupWatches } from "~/api/features/GroupWatches/abstractions.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { NAVIGATION_MENUS_BUILD_TASK } from "~/api/domain/constants.js";
import { NAVIGATION_MENUS_BUILD_RECORD_TYPE } from "~/shared/buildRecordType.js";
import { BuildRecordId } from "~/api/domain/BuildRecordId.js";
import { MenuWatchIds } from "~/api/domain/MenuWatchIds.js";
import { MenuTreesWatchIds } from "~/api/domain/MenuTreesWatchIds.js";
import { PendingDeletions } from "~/api/domain/PendingDeletions.js";
import { BuildErrorMessage } from "~/api/domain/BuildErrorMessage.js";
import { StaleOwnerErrors } from "~/api/domain/StaleOwnerErrors.js";
import { BuildKeyWinners } from "~/api/domain/BuildKeyWinners.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuGroup } from "~/api/domain/NavigationMenuGroup.js";
import type { NavigationMenuBuildError } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { NavigationMenuGroupOwner } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { NavigationMenuGroupOwnerPatch } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { NavigationMenuGroupRequest } from "~/api/domain/NavigationMenuGroupRequest.js";
import type { NavigationMenuBuild } from "~/api/domain/NavigationMenuBuild.js";
import type { NavigationMenuBuildKey } from "~/api/domain/NavigationMenuBuild.js";
import type { NavigationMenuSyncState } from "~/api/domain/NavigationMenuSyncState.js";
import type { NavigationSettings } from "~/api/domain/NavigationSettings.js";
import type { BuildGroupTaskInput } from "./types.js";
import type { BuildGroupTaskOutput } from "./types.js";

type IRunParams = TaskHandler.RunParams<BuildGroupTaskInput, BuildGroupTaskOutput>;
type IController = IRunParams["controller"];

/** Every menu of the pass is built, cleanup is done; the task goes on to finish. */
interface IPassFinished {
    status: "finished";
}

/** Close to timeout: the task continues with the pass's progress. */
interface IPassContinue {
    status: "continue";
}

/** The owner token is no longer ours: stop without writing. */
interface IPassReleased {
    status: "released";
}

interface IPassFailed {
    status: "failed";
    error: NavigationMenuPersistenceError;
}

type IPassOutcome = IPassFinished | IPassContinue | IPassReleased | IPassFailed;

interface IPassParams {
    groupKey: string;
    ownerToken: string;
    request: NavigationMenuGroupRequest | null;
    owner: NavigationMenuGroupOwner;
    /** Mutated: menus built in this pass are added, menus the sync step published are removed. */
    doneMenuIds: string[];
    controller: IController;
}

interface IBuildMenusParams extends IPassParams {
    group: NavigationMenuGroup;
    settings: NavigationSettings;
    published: NavigationMenu[];
    statesById: Map<string, NavigationMenuSyncState>;
    /** The copies' latest revisions after the sync step. */
    copyLatestById: Map<string, NavigationMenu>;
}

interface ICleanUpParams extends IPassParams {
    keys: NavigationMenuBuildKey[];
    groupBuilds: NavigationMenuBuild[];
    menuIds: string[];
    published: NavigationMenu[];
    statesById: Map<string, NavigationMenuSyncState>;
}

interface ISettleWatchesParams extends IPassParams {
    /** Keys of the menus the pass builds. */
    keys: NavigationMenuBuildKey[];
    /** The menus the pass builds. */
    published: NavigationMenu[];
    /** What the group's trees watch; all of it was added in this pass. */
    treeWatchIds: MenuTreesWatchIds;
    /** Every tree's ids are known, so an id outside the set is no longer watched. */
    treesComplete: boolean;
}

interface IRemoveGroupParams extends IPassParams {
    groupBuilds: NavigationMenuBuild[];
}

const SAME_LANGUAGE_MESSAGE = "Another menu of this group has the same language.";

class BuildGroupTaskHandlerImpl implements TaskHandler.Interface<
    BuildGroupTaskInput,
    BuildGroupTaskOutput
> {
    public constructor(
        private readonly owners: GroupOwnerRepository.Interface,
        private readonly requests: GroupRequestRepository.Interface,
        private readonly groups: MenuGroupRepository.Interface,
        private readonly groupMembers: GroupMembersRepository.Interface,
        private readonly publishedMenus: ListPublishedMenusRepository.Interface,
        private readonly latestMenus: ListLatestMenusRepository.Interface,
        private readonly builds: MenuBuildRepository.Interface,
        private readonly syncStates: SyncStateRepository.Interface,
        private readonly navigationSettings: GetNavigationSettingsRepository.Interface,
        private readonly menuBuilder: MenuBuilder.Interface,
        private readonly fingerprint: BuildFingerprint.Interface,
        private readonly nodeTypes: NodeTypeRegistry.Interface,
        private readonly triggerGroupBuild: TriggerGroupBuild.Interface,
        private readonly syncGroupCopies: SyncGroupCopies.Interface,
        private readonly groupWatches: GroupWatches.Interface,
        private readonly notifyRecordChange: NotifyRecordChangeUseCase.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async run(params: IRunParams) {
        const { input, controller } = params;
        const { groupKey, ownerToken } = input;
        let requestId = input.requestId;
        let doneMenuIds = [...(input.doneMenuIds ?? [])];
        /** Another task took the group over: this run stops without the post-release check. */
        let lostOwnership = false;

        while (input.released !== true) {
            // Owner and request. The heartbeat update checks the token in the same read.
            const requestResult = await this.requests.get(groupKey);
            if (requestResult.isFail()) {
                // A read or write failed: the next iteration retries with the same progress.
                return controller.response.continue({
                    groupKey,
                    ownerToken,
                    requestId,
                    doneMenuIds,
                    released: false
                });
            }
            const request = requestResult.value;

            const ownerResult = await this.owners.update(
                groupKey,
                { heartbeatAt: new Date().toISOString() },
                ownerToken
            );
            if (ownerResult.isFail()) {
                // A read or write failed: the next iteration retries with the same progress.
                return controller.response.continue({
                    groupKey,
                    ownerToken,
                    requestId,
                    doneMenuIds,
                    released: false
                });
            }
            if (!ownerResult.value) {
                lostOwnership = true;
                break;
            }

            if (request?.requestId !== requestId) {
                requestId = request?.requestId;
                doneMenuIds = [];
            }

            const pass = await this.runPass({
                groupKey,
                ownerToken,
                request,
                owner: ownerResult.value,
                doneMenuIds,
                controller
            });
            if (pass.status === "failed") {
                // A read or write failed: the next iteration retries with the same progress.
                return controller.response.continue({
                    groupKey,
                    ownerToken,
                    requestId,
                    doneMenuIds,
                    released: false
                });
            }
            if (pass.status === "released") {
                lostOwnership = true;
                break;
            }
            if (pass.status === "continue") {
                return controller.response.continue({
                    groupKey,
                    ownerToken,
                    requestId,
                    doneMenuIds,
                    released: false
                });
            }

            // Finish, unless the request changed during the pass.
            const latestResult = await this.requests.get(groupKey);
            if (latestResult.isFail()) {
                // A read or write failed: the next iteration retries with the same progress.
                return controller.response.continue({
                    groupKey,
                    ownerToken,
                    requestId,
                    doneMenuIds,
                    released: false
                });
            }
            if (latestResult.value?.requestId !== requestId) {
                if (controller.runtime.isCloseToTimeout()) {
                    // The next iteration sees the changed request and starts a new pass.
                    return controller.response.continue({
                        groupKey,
                        ownerToken,
                        requestId,
                        doneMenuIds,
                        released: false
                    });
                }
                continue;
            }

            const releasedResult = await this.owners.update(
                groupKey,
                { ownerToken: null, buildTaskId: null, handledRequestId: requestId ?? null },
                ownerToken
            );
            if (releasedResult.isFail()) {
                // A read or write failed: the next iteration retries with the same progress.
                return controller.response.continue({
                    groupKey,
                    ownerToken,
                    requestId,
                    doneMenuIds,
                    released: false
                });
            }
            if (!releasedResult.value) {
                lostOwnership = true;
            }
            break;
        }

        /*
         * The run ended (the group was released, or another task owns it now): the admin tabs of
         * the identity that started the build read the group's build state back. Sent once per
         * run; an iteration that only repeats the post-release check sent it already.
         */
        if (input.released !== true) {
            try {
                await this.notifyRecordChange.execute({
                    type: NAVIGATION_MENUS_BUILD_RECORD_TYPE,
                    id: groupKey,
                    change: "updated",
                    identityId: controller.state.getTask().createdBy.id
                });
            } catch (error) {
                this.logger.error(
                    { error, groupKey },
                    "The navigation menu build message could not be sent."
                );
            }
        }
        if (lostOwnership) {
            return controller.response.done();
        }

        /*
         * After the release. A request stored between the last check and the release found a
         * live owner and started no task: start one for it. A failure here continues with
         * `released: true`, so the next iteration repeats only this check.
         */
        const afterResult = await this.requests.get(groupKey);
        if (afterResult.isFail()) {
            return controller.response.continue({
                groupKey,
                ownerToken,
                requestId,
                doneMenuIds,
                released: true
            });
        }
        if (afterResult.value?.requestId !== requestId) {
            const ownerAfterResult = await this.owners.get(groupKey);
            if (ownerAfterResult.isFail()) {
                return controller.response.continue({
                    groupKey,
                    ownerToken,
                    requestId,
                    doneMenuIds,
                    released: true
                });
            }
            if (!ownerAfterResult.value?.ownerToken) {
                const triggered = await this.triggerGroupBuild.execute({
                    groupKeys: [groupKey]
                });
                if (triggered.isFail()) {
                    return controller.response.continue({
                        groupKey,
                        ownerToken,
                        requestId,
                        doneMenuIds,
                        released: true
                    });
                }
            }
        }

        return controller.response.done();
    }

    /** One pass: reads, build and cleanup. */
    private async runPass(params: IPassParams): Promise<IPassOutcome> {
        const { groupKey, request } = params;

        // Every read of the pass, one call each.
        const groupResult = await this.groups.get(groupKey);
        if (groupResult.isFail()) {
            return { status: "failed", error: groupResult.error };
        }
        const group = groupResult.value;

        const groupBuildsResult = await this.builds.listByGroup(groupKey);
        if (groupBuildsResult.isFail()) {
            return { status: "failed", error: groupBuildsResult.error };
        }
        const listedBuilds = groupBuildsResult.value;

        if (!group) {
            // The root was deleted.
            return this.removeGroup({ ...params, groupBuilds: listedBuilds });
        }

        const settingsResult = await this.navigationSettings.execute();
        if (settingsResult.isFail()) {
            return { status: "failed", error: settingsResult.error };
        }

        /*
         * The members are read by id, so a menu the group list still shows after it left the
         * group is not built, and one the list has not caught up with is.
         */
        const membersResult = await this.groupMembers.execute(groupKey);
        if (membersResult.isFail()) {
            return { status: "failed", error: membersResult.error };
        }

        const deleted = request?.deletedMenuIds ?? {};
        const records = membersResult.value.filter(
            record => !Object.hasOwn(deleted, record.menuId)
        );
        const recordMenuIds = records.map(record => record.menuId);
        const menuIds = [...new Set(recordMenuIds)];

        const publishedResult = await this.publishedMenus.execute(menuIds);
        if (publishedResult.isFail()) {
            return { status: "failed", error: publishedResult.error };
        }

        /*
         * The build list can lag (OpenSearch): the keys of the group's menus that are not
         * published are read directly, so a stale build is found without the list.
         */
        const publishedIdsList = publishedResult.value.map(menu => menu.menuId);
        const publishedIds = new Set(publishedIdsList);
        const publishedKeyRecordIds = publishedResult.value.map(menu =>
            BuildRecordId.from({ slug: group.slug, language: menu.language }).toString()
        );
        const publishedKeyIds = new Set(publishedKeyRecordIds);
        const copyRecords = records.filter(record => !!record.source);
        const copyMenuIds = copyRecords.map(record => record.menuId);
        const copyIds = new Set(copyMenuIds);
        // A language copy watches its latest tree too, so it is read even when it is published.
        const latestMenuIds = menuIds.filter(
            menuId => !publishedIds.has(menuId) || copyIds.has(menuId)
        );
        const latestResult = await this.latestMenus.execute(latestMenuIds);
        if (latestResult.isFail()) {
            return { status: "failed", error: latestResult.error };
        }
        const candidateKeysById = new Map<string, NavigationMenuBuildKey>();
        const unpublishedMenus = latestResult.value.filter(menu => !publishedIds.has(menu.menuId));
        for (const menu of unpublishedMenus) {
            const key: NavigationMenuBuildKey = { slug: group.slug, language: menu.language };
            const id = BuildRecordId.from(key).toString();
            if (!publishedKeyIds.has(id)) {
                candidateKeysById.set(id, key);
            }
        }
        const candidateKeys = [...candidateKeysById.values()];
        const candidatesResult = await this.builds.getMany(candidateKeys);
        if (candidatesResult.isFail()) {
            return { status: "failed", error: candidatesResult.error };
        }
        const groupBuildsById = new Map<string, NavigationMenuBuild>();
        for (const build of [...listedBuilds, ...candidatesResult.value]) {
            if (build.groupId === groupKey) {
                const buildRecordId = BuildRecordId.from(build).toString();
                groupBuildsById.set(buildRecordId, build);
            }
        }
        const groupBuilds = [...groupBuildsById.values()];

        const groupBuildMenuIds = groupBuilds.map(build => build.menuId);
        const stateMenuIds = [...new Set([...menuIds, ...groupBuildMenuIds])];
        const statesResult = await this.syncStates.getMany(stateMenuIds);
        if (statesResult.isFail()) {
            return { status: "failed", error: statesResult.error };
        }

        /*
         * The group is watched before anything is resolved: a target that changes while the pass
         * runs then finds the group and requests another pass.
         */
        const copyLatest = latestResult.value.filter(menu => copyIds.has(menu.menuId));
        const watchedBefore = this.collectWatchIds(groupKey, [
            ...publishedResult.value,
            ...copyLatest
        ]);
        const watchedResult = await this.groupWatches.add({
            groupKey,
            ownerToken: params.ownerToken,
            watchIds: watchedBefore.watchIds
        });
        if (watchedResult.isFail()) {
            return { status: "failed", error: watchedResult.error };
        }
        if (watchedResult.value === "released") {
            return { status: "released" };
        }

        // Language copies follow their sources before the group is built.
        const syncResult = await this.syncGroupCopies.execute({
            groupKey,
            ownerToken: params.ownerToken,
            records,
            published: publishedResult.value,
            states: statesResult.value,
            builds: groupBuilds,
            request,
            owner: params.owner,
            isCloseToTimeout: () => params.controller.runtime.isCloseToTimeout()
        });
        if (syncResult.isFail()) {
            return { status: "failed", error: syncResult.error };
        }
        const sync = syncResult.value;

        // A menu the step published is built again, even when this request built it already.
        for (const menuId of sync.publishedMenuIds) {
            const index = params.doneMenuIds.indexOf(menuId);
            if (index !== -1) {
                params.doneMenuIds.splice(index, 1);
            }
        }
        if (sync.status === "released") {
            return { status: "released" };
        }
        if (sync.status === "continue") {
            return { status: "continue" };
        }

        // The same for the trees the sync step wrote.
        const treeWatchIds = this.collectWatchIds(groupKey, [...sync.published, ...sync.latest]);
        const syncedWatchIds = treeWatchIds.without(watchedBefore);
        if (syncedWatchIds.length > 0) {
            const syncedResult = await this.groupWatches.add({
                groupKey,
                ownerToken: params.ownerToken,
                watchIds: syncedWatchIds
            });
            if (syncedResult.isFail()) {
                return { status: "failed", error: syncedResult.error };
            }
            if (syncedResult.value === "released") {
                return { status: "released" };
            }
        }
        const treesComplete =
            watchedBefore.failures.length === 0 && treeWatchIds.failures.length === 0;

        const { winners: published, losers } = BuildKeyWinners.select(sync.published, group);
        const statesById = new Map<string, NavigationMenuSyncState>();
        for (const state of sync.states) {
            statesById.set(state.menuId, state);
        }

        // A build is never saved over a build of another group.
        const keysById = new Map<string, NavigationMenuBuildKey>();
        for (const menu of published) {
            const key: NavigationMenuBuildKey = { slug: group.slug, language: menu.language };
            const keyRecordId = BuildRecordId.from(key).toString();
            keysById.set(keyRecordId, key);
        }
        const keys = [...keysById.values()];

        const heldResult = await this.builds.getMany(keys);
        if (heldResult.isFail()) {
            return { status: "failed", error: heldResult.error };
        }
        const conflict = heldResult.value.some(build => build.groupId !== groupKey);
        if (conflict || params.owner.slugConflict) {
            const conflictResult = await this.owners.update(
                groupKey,
                { slugConflict: conflict, heartbeatAt: new Date().toISOString() },
                params.ownerToken
            );
            if (conflictResult.isFail()) {
                return { status: "failed", error: conflictResult.error };
            }
            if (!conflictResult.value) {
                return { status: "released" };
            }
        }
        if (conflict) {
            // Nothing is built, so the builds that stay live keep their watch ids.
            const settledResult = await this.groupWatches.settle({
                groupKey,
                ownerToken: params.ownerToken,
                watchIds: treeWatchIds.watchIds,
                remove: false
            });
            if (settledResult.isFail()) {
                return { status: "failed", error: settledResult.error };
            }
            if (settledResult.value === "released") {
                return { status: "released" };
            }
            // Deleted menus must not stay live while the conflict lasts.
            return this.removeDeletedMenus({ ...params, groupBuilds });
        }

        if (losers.length > 0) {
            const loserErrors: Record<string, NavigationMenuBuildError> = {};
            for (const menu of losers) {
                loserErrors[menu.menuId] = {
                    message: SAME_LANGUAGE_MESSAGE,
                    at: new Date().toISOString()
                };
            }
            const loserResult = await this.owners.update(
                groupKey,
                { buildErrors: loserErrors, heartbeatAt: new Date().toISOString() },
                params.ownerToken
            );
            if (loserResult.isFail()) {
                return { status: "failed", error: loserResult.error };
            }
            if (!loserResult.value) {
                return { status: "released" };
            }
        }

        // Build every published menu not built in this pass yet.
        const copyLatestEntries = sync.latest.map((menu): [string, NavigationMenu] => [
            menu.menuId,
            menu
        ]);
        const built = await this.buildMenus({
            ...params,
            group,
            settings: settingsResult.value,
            published,
            statesById,
            copyLatestById: new Map(copyLatestEntries)
        });
        if (built.status !== "finished") {
            return built;
        }

        const cleaned = await this.cleanUp({
            ...params,
            keys,
            groupBuilds,
            menuIds,
            published,
            statesById
        });
        if (cleaned.status !== "finished") {
            return cleaned;
        }

        return this.settleWatches({ ...params, keys, published, treeWatchIds, treesComplete });
    }

    private collectWatchIds(groupKey: string, menus: NavigationMenu[]): MenuTreesWatchIds {
        const collected = MenuTreesWatchIds.collect(menus, type => this.nodeTypes.get(type));
        for (const { menuId, error } of collected.failures) {
            this.logger.error(
                { error, groupKey, menuId },
                "The watch ids of a navigation menu could not be collected."
            );
        }
        return collected;
    }

    /** Watches the targets of generated nodes and stops watching what no menu uses any more. */
    private async settleWatches(params: ISettleWatchesParams): Promise<IPassOutcome> {
        const { groupKey, ownerToken, treeWatchIds, treesComplete } = params;

        // Read from the builds: a continued run did not build every menu itself.
        const buildsResult = await this.builds.getMany(params.keys);
        if (buildsResult.isFail()) {
            return { status: "failed", error: buildsResult.error };
        }
        const watchIds = treeWatchIds.withGenerated(buildsResult.value);

        const addedResult = await this.groupWatches.add({ groupKey, ownerToken, watchIds });
        if (addedResult.isFail()) {
            return { status: "failed", error: addedResult.error };
        }
        if (addedResult.value === "released") {
            return { status: "released" };
        }

        /*
         * A menu whose build failed keeps its old build, which still needs its watch ids. The
         * read stays right before `settle`, which checks the owner token on the same cached read.
         */
        const ownerResult = await this.owners.get(groupKey);
        if (ownerResult.isFail()) {
            return { status: "failed", error: ownerResult.error };
        }
        const owner = ownerResult.value;
        if (owner?.ownerToken !== ownerToken) {
            return { status: "released" };
        }
        const hasFailedMenu = params.published.some(menu =>
            Object.hasOwn(owner.buildErrors, menu.menuId)
        );

        const settledResult = await this.groupWatches.settle({
            groupKey,
            ownerToken,
            watchIds,
            remove: treesComplete && !hasFailedMenu
        });
        if (settledResult.isFail()) {
            return { status: "failed", error: settledResult.error };
        }
        if (settledResult.value === "released") {
            return { status: "released" };
        }

        return { status: "finished" };
    }

    private async buildMenus(params: IBuildMenusParams): Promise<IPassOutcome> {
        const { groupKey, ownerToken, group, settings, doneMenuIds, controller } = params;

        for (const menu of params.published) {
            if (doneMenuIds.includes(menu.menuId)) {
                continue;
            }

            let failure: string | null = null;
            try {
                const output = await this.menuBuilder.execute({ menu, settings });
                const fingerprint = await this.fingerprint.compute(menu);

                const ownerResult = await this.owners.get(groupKey);
                if (ownerResult.isFail()) {
                    return { status: "failed", error: ownerResult.error };
                }
                if (ownerResult.value?.ownerToken !== ownerToken) {
                    return { status: "released" };
                }

                const savedResult = await this.builds.save({
                    slug: group.slug,
                    language: menu.language,
                    menuId: menu.menuId,
                    groupId: groupKey,
                    fingerprint,
                    resolvedTree: output.nodes,
                    nodeIssues: output.nodeIssues,
                    generatedWatchIds: output.generatedWatchIds,
                    builtAt: new Date().toISOString()
                });
                if (savedResult.isFail()) {
                    failure = savedResult.error.message;
                } else {
                    /*
                     * A copy also watches its latest tree, so a system-written draft that is
                     * not published yet (flags of `publishWhenTranslated`) keeps its watch ids.
                     */
                    const copyLatest = params.copyLatestById.get(menu.menuId);
                    const watchIds = [
                        ...MenuWatchIds.collect(menu.tree, type => this.nodeTypes.get(type)),
                        ...output.generatedWatchIds
                    ];
                    if (copyLatest) {
                        const copyWatchIds = MenuWatchIds.collect(copyLatest.tree, type =>
                            this.nodeTypes.get(type)
                        );
                        watchIds.push(...copyWatchIds);
                    }
                    const systemWatchIds = [...new Set(watchIds)];
                    const stateResult = await this.syncStates.update(menu.menuId, {
                        systemWatchIds
                    });
                    if (stateResult.isFail()) {
                        failure = stateResult.error.message;
                    }
                }
            } catch (error) {
                failure = BuildErrorMessage.from(error);
            }

            let ownerPatch: NavigationMenuGroupOwnerPatch;
            if (failure === null) {
                ownerPatch = {
                    buildErrors: { [menu.menuId]: null },
                    everBuilt: true,
                    heartbeatAt: new Date().toISOString()
                };
            } else {
                const at = new Date().toISOString();
                ownerPatch = {
                    buildErrors: { [menu.menuId]: { message: failure, at } },
                    heartbeatAt: at
                };
            }
            const ownerResult = await this.owners.update(groupKey, ownerPatch, ownerToken);
            if (ownerResult.isFail()) {
                return { status: "failed", error: ownerResult.error };
            }
            if (!ownerResult.value) {
                return { status: "released" };
            }

            doneMenuIds.push(menu.menuId);
            if (controller.runtime.isCloseToTimeout()) {
                return { status: "continue" };
            }
        }

        return { status: "finished" };
    }

    private async cleanUp(params: ICleanUpParams): Promise<IPassOutcome> {
        const { groupKey, ownerToken, request, owner, statesById } = params;

        const passKeyIds = params.keys.map(key => BuildRecordId.from(key).toString());
        const passKeys = new Set(passKeyIds);
        const staleBuilds = params.groupBuilds.filter(build => {
            const buildRecordId = BuildRecordId.from(build).toString();
            return !passKeys.has(buildRecordId);
        });
        const pending = PendingDeletions.of(request, owner);

        // A deleted menu loses its sync state before its builds.
        const pendingMenuIds = Object.keys(pending);
        const deletedStatesResult = await this.syncStates.deleteMany(pendingMenuIds);
        if (deletedStatesResult.isFail()) {
            return { status: "failed", error: deletedStatesResult.error };
        }

        const deletedBuildsResult = await this.builds.deleteMany(
            staleBuilds.map(build => ({ slug: build.slug, language: build.language }))
        );
        if (deletedBuildsResult.isFail()) {
            return { status: "failed", error: deletedBuildsResult.error };
        }

        /*
         * A menu that still exists but has no build any more keeps its sync state, with nothing
         * to watch.
         */
        const deleted = request?.deletedMenuIds ?? {};
        const publishedMenuIds = params.published.map(menu => menu.menuId);
        const publishedIds = new Set(publishedMenuIds);
        const existingIds = new Set(params.menuIds);
        const staleBuildMenuIds = staleBuilds.map(build => build.menuId);
        const staleMenuIds = [...new Set(staleBuildMenuIds)];
        const unbuiltIds = staleMenuIds.filter(
            menuId =>
                existingIds.has(menuId) &&
                !publishedIds.has(menuId) &&
                !Object.hasOwn(deleted, menuId)
        );
        const watchingIds = unbuiltIds.filter(menuId => {
            const state = statesById.get(menuId);
            return !!state && state.systemWatchIds.length > 0;
        });
        const clearedResult = await this.syncStates.updateMany(watchingIds, {
            systemWatchIds: []
        });
        if (clearedResult.isFail()) {
            return { status: "failed", error: clearedResult.error };
        }

        /*
         * The error entries of menus that are not members of the group any more (deleted,
         * moved or detached) go with them; a member's entry stays while its error lasts.
         */
        const memberIds = new Set(params.menuIds);
        const buildErrors = StaleOwnerErrors.removals(owner.buildErrors, memberIds);
        const syncErrors = StaleOwnerErrors.removals(owner.syncErrors, memberIds);
        const hasStaleErrors =
            Object.keys(buildErrors).length > 0 || Object.keys(syncErrors).length > 0;

        if (Object.keys(pending).length > 0 || hasStaleErrors) {
            const handledPatch: NavigationMenuGroupOwnerPatch = {
                heartbeatAt: new Date().toISOString()
            };
            if (Object.keys(pending).length > 0) {
                handledPatch.deletionsHandledAt = pending;
            }
            if (hasStaleErrors) {
                handledPatch.buildErrors = buildErrors;
                handledPatch.syncErrors = syncErrors;
            }
            const handledResult = await this.owners.update(groupKey, handledPatch, ownerToken);
            if (handledResult.isFail()) {
                return { status: "failed", error: handledResult.error };
            }
            if (!handledResult.value) {
                return { status: "released" };
            }
        }

        return { status: "finished" };
    }

    /** Sync states, then builds, of deleted menus not handled yet; records them as handled. */
    private async removeDeletedMenus(params: IRemoveGroupParams): Promise<IPassOutcome> {
        const { groupKey, ownerToken, request, owner, groupBuilds } = params;

        const pending = PendingDeletions.of(request, owner);
        if (Object.keys(pending).length === 0) {
            return { status: "finished" };
        }

        const pendingMenuIds = Object.keys(pending);
        const deletedStatesResult = await this.syncStates.deleteMany(pendingMenuIds);
        if (deletedStatesResult.isFail()) {
            return { status: "failed", error: deletedStatesResult.error };
        }

        const pendingBuilds = groupBuilds.filter(build => Object.hasOwn(pending, build.menuId));
        const pendingBuildKeys = pendingBuilds.map(build => ({
            slug: build.slug,
            language: build.language
        }));
        const deletedBuildsResult = await this.builds.deleteMany(pendingBuildKeys);
        if (deletedBuildsResult.isFail()) {
            return { status: "failed", error: deletedBuildsResult.error };
        }

        const handledResult = await this.owners.update(
            groupKey,
            { deletionsHandledAt: pending, heartbeatAt: new Date().toISOString() },
            ownerToken
        );
        if (handledResult.isFail()) {
            return { status: "failed", error: handledResult.error };
        }
        if (!handledResult.value) {
            return { status: "released" };
        }

        return { status: "finished" };
    }

    private async removeGroup(params: IRemoveGroupParams): Promise<IPassOutcome> {
        const { groupKey, ownerToken, request, owner, groupBuilds } = params;

        const groupBuildMenuIds = groupBuilds.map(build => build.menuId);
        const deletedMenuIds = Object.keys(request?.deletedMenuIds ?? {});
        const menuIds = [...new Set([...groupBuildMenuIds, ...deletedMenuIds])];

        const deletedStatesResult = await this.syncStates.deleteMany(menuIds);
        if (deletedStatesResult.isFail()) {
            return { status: "failed", error: deletedStatesResult.error };
        }

        const groupBuildKeys = groupBuilds.map(build => ({
            slug: build.slug,
            language: build.language
        }));
        const deletedBuildsResult = await this.builds.deleteMany(groupBuildKeys);
        if (deletedBuildsResult.isFail()) {
            return { status: "failed", error: deletedBuildsResult.error };
        }

        const pending = PendingDeletions.of(request, owner);
        if (Object.keys(pending).length > 0) {
            const handledResult = await this.owners.update(
                groupKey,
                { deletionsHandledAt: pending, heartbeatAt: new Date().toISOString() },
                ownerToken
            );
            if (handledResult.isFail()) {
                return { status: "failed", error: handledResult.error };
            }
            if (!handledResult.value) {
                return { status: "released" };
            }
        }

        const settledResult = await this.groupWatches.settle({
            groupKey,
            ownerToken,
            watchIds: [],
            remove: true
        });
        if (settledResult.isFail()) {
            return { status: "failed", error: settledResult.error };
        }
        if (settledResult.value === "released") {
            return { status: "released" };
        }

        return { status: "finished" };
    }
}

const BuildGroupTaskHandler = TaskHandler.createImplementation({
    implementation: BuildGroupTaskHandlerImpl,
    dependencies: [
        GroupOwnerRepository,
        GroupRequestRepository,
        MenuGroupRepository,
        GroupMembersRepository,
        ListPublishedMenusRepository,
        ListLatestMenusRepository,
        MenuBuildRepository,
        SyncStateRepository,
        GetNavigationSettingsRepository,
        MenuBuilder,
        BuildFingerprint,
        NodeTypeRegistry,
        TriggerGroupBuild,
        SyncGroupCopies,
        GroupWatches,
        NotifyRecordChangeUseCase,
        Logger
    ]
});

class BuildGroupTaskDefinition implements TaskDefinition.Interface {
    public readonly id = NAVIGATION_MENUS_BUILD_TASK;
    public readonly title = "Build Navigation Menu Group";
    public readonly maxIterations = 50;
    public readonly isPrivate = true;
    public readonly databaseLogs = false;
    public readonly description =
        "Build every published menu of a navigation menu group and remove stale builds.";
    public readonly selfCleanup = "always";

    handler = BuildGroupTaskHandler;
}

export const BuildGroupTask = TaskDefinition.createImplementation({
    implementation: BuildGroupTaskDefinition,
    dependencies: []
});
