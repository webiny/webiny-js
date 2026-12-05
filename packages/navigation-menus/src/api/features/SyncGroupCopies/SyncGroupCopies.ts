import { Result } from "@webiny/feature/api";
import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
import { SyncGroupCopies as SyncGroupCopiesAbstraction } from "./abstractions.js";
import { ListLatestMenusRepository } from "~/api/features/ListLatestMenus/abstractions.js";
import { MenuRevisionTreesRepository } from "~/api/features/MenuRevisionTrees/abstractions.js";
import { SyncCopyInBuild } from "~/api/features/SyncCopyInBuild/abstractions.js";
import { menuTreeHash } from "~/api/domain/menuTreeHash.js";
import { toSourceTree } from "~/api/domain/sourceTree.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuBuild } from "~/api/domain/NavigationMenuBuild.js";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSyncState } from "~/api/domain/NavigationMenuSyncState.js";

type IStatus = SyncGroupCopiesAbstraction.Output["status"];

/** What the step has done so far in this call. */
interface IProgress {
    publishedById: Map<string, NavigationMenu>;
    publishedMenuIds: string[];
    statesById: Map<string, NavigationMenuSyncState>;
    /** The copies' latest revisions. */
    latestById: Map<string, NavigationMenu>;
    /** A system write or publish happened: from here on the step never fails. */
    wrote: boolean;
}

/** A copy that syncs in this pass, before its source's previous tree is known. */
interface ISyncingCopy {
    record: NavigationMenuSettingsRecord;
    source: SyncCopyInBuild.Source;
    /** The source hash the copy last synced from. */
    lastSyncedHash?: string;
    forcedAt?: string;
}

/** Node ids of a build with a `notLive` issue. */
const notLiveNodeIds = (build: NavigationMenuBuild | undefined): string[] =>
    build
        ? Object.keys(build.nodeIssues).filter(nodeId =>
              build.nodeIssues[nodeId].some(issue => issue.code === "notLive")
          )
        : [];

const output = (status: IStatus, progress: IProgress): SyncGroupCopiesAbstraction.Output => ({
    status,
    published: Array.from(progress.publishedById.values()),
    publishedMenuIds: progress.publishedMenuIds,
    latest: Array.from(progress.latestById.values()),
    states: Array.from(progress.statesById.values())
});

class SyncGroupCopiesImpl implements SyncGroupCopiesAbstraction.Interface {
    constructor(
        private readonly latestMenus: ListLatestMenusRepository.Interface,
        private readonly revisionTrees: MenuRevisionTreesRepository.Interface,
        private readonly syncCopy: SyncCopyInBuild.Interface
    ) {}

    async execute(
        input: SyncGroupCopiesAbstraction.Input
    ): Promise<Result<SyncGroupCopiesAbstraction.Output, NavigationMenuPersistenceError>> {
        const { groupKey, ownerToken, request } = input;
        const progress: IProgress = {
            publishedById: new Map(input.published.map(menu => [menu.menuId, menu])),
            publishedMenuIds: [],
            statesById: new Map(input.states.map(state => [state.menuId, state])),
            latestById: new Map(),
            wrote: false
        };

        const copies = input.records
            .filter(record => !!record.source && record.groupId === groupKey)
            .sort((a, b) => a.menuId.localeCompare(b.menuId));
        if (copies.length === 0) {
            return Result.ok(output("finished", progress));
        }

        const latestResult = await this.latestMenus.execute(copies.map(copy => copy.menuId));
        if (latestResult.isFail()) {
            return Result.fail(latestResult.error);
        }
        const latestById = new Map(latestResult.value.map(menu => [menu.menuId, menu]));
        progress.latestById = new Map(latestById);

        // Sources with a published revision; a copy whose source has none does not sync.
        const sourcesById = new Map<string, SyncCopyInBuild.Source>();
        for (const record of copies) {
            const sourceMenu = progress.publishedById.get(record.source ?? "");
            if (sourceMenu && !sourcesById.has(sourceMenu.menuId)) {
                const tree = toSourceTree(sourceMenu.tree);
                sourcesById.set(sourceMenu.menuId, {
                    menuId: sourceMenu.menuId,
                    tree,
                    hash: menuTreeHash(tree)
                });
            }
        }

        // A copy syncs on a pending forced sync, or, outside `manual`, on a changed source; it is
        // re-mapped on a pending forced sync, or outside `manual`.
        const syncingById = new Map<string, ISyncingCopy>();
        const remapById = new Map<string, SyncCopyInBuild.Remap>();
        for (const record of copies) {
            const source = sourcesById.get(record.source ?? "");
            if (!source) {
                continue;
            }
            const menuId = record.menuId;
            const requestedAt =
                request && Object.hasOwn(request.syncRequestedAt, menuId)
                    ? request.syncRequestedAt[menuId]
                    : undefined;
            const handledAt = Object.hasOwn(input.owner.syncHandledAt, menuId)
                ? input.owner.syncHandledAt[menuId]
                : "";
            const forcedAt = requestedAt && requestedAt > handledAt ? requestedAt : undefined;
            const lastSyncedHash =
                progress.statesById.get(menuId)?.lastSyncedSourceHash ?? record.clonedSourceHash;
            if (forcedAt || (record.syncMode !== "manual" && source.hash !== lastSyncedHash)) {
                syncingById.set(menuId, { record, source, lastSyncedHash, forcedAt });
            }
            if (forcedAt || record.syncMode !== "manual") {
                const build = input.builds.find(item => item.menuId === menuId);
                remapById.set(menuId, { source, deadNodeIds: notLiveNodeIds(build) });
            }
        }

        // One read of the source's revisions for the trees the syncing copies last synced from.
        // Every copy of a group has the group's root as its source.
        const syncing = Array.from(syncingById.values());
        const previousSourceId = syncing[0]?.source.menuId;
        const hashes = new Set<string>();
        for (const item of syncing) {
            if (item.lastSyncedHash && item.source.menuId === previousSourceId) {
                hashes.add(item.lastSyncedHash);
            }
        }
        let previousTrees = new Map<string, NavigationMenuNode[]>();
        if (previousSourceId && hashes.size > 0) {
            const treesResult = await this.revisionTrees.findByTreeHashes(
                previousSourceId,
                Array.from(hashes)
            );
            if (treesResult.isFail()) {
                return Result.fail(treesResult.error);
            }
            previousTrees = treesResult.value;
        }

        let owner = input.owner;
        /** A copy an editor saved after the step's read: the step runs again. */
        let unhandled = false;

        for (const record of copies) {
            const menuId = record.menuId;
            const latest = latestById.get(menuId);
            if (!latest) {
                continue;
            }
            const item = syncingById.get(menuId);
            const turnResult = await this.syncCopy.execute({
                groupKey,
                ownerToken,
                record,
                latest,
                published: progress.publishedById.get(menuId) ?? null,
                state: progress.statesById.get(menuId) ?? null,
                owner,
                plan: item
                    ? {
                          source: item.source,
                          previousSourceTree:
                              item.lastSyncedHash && item.source.menuId === previousSourceId
                                  ? previousTrees.get(item.lastSyncedHash)
                                  : undefined,
                          forcedAt: item.forcedAt
                      }
                    : null,
                remap: remapById.get(menuId) ?? null,
                wroteBefore: progress.wrote,
                hasBuild: input.builds.some(build => build.menuId === menuId)
            });
            if (turnResult.isFail()) {
                return Result.fail(turnResult.error);
            }
            const turn = turnResult.value;
            progress.wrote = progress.wrote || turn.wrote;
            owner = turn.owner;
            progress.latestById.set(menuId, turn.latest);
            if (turn.state) {
                progress.statesById.set(menuId, turn.state);
            }
            if (turn.published) {
                progress.publishedById.set(menuId, turn.published);
                progress.publishedMenuIds.push(menuId);
            }
            if (turn.status === "released" || turn.status === "continue") {
                return Result.ok(output(turn.status, progress));
            }
            if (turn.status === "changed") {
                unhandled = true;
            }

            if (input.isCloseToTimeout()) {
                return Result.ok(output("continue", progress));
            }
        }

        return Result.ok(output(unhandled ? "continue" : "finished", progress));
    }
}

export const SyncGroupCopies = SyncGroupCopiesAbstraction.createImplementation({
    implementation: SyncGroupCopiesImpl,
    dependencies: [ListLatestMenusRepository, MenuRevisionTreesRepository, SyncCopyInBuild]
});
