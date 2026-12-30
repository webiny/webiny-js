import { Result } from "@webiny/feature/api";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { SyncGroupCopies as SyncGroupCopiesAbstraction } from "./abstractions.js";
import { ListLatestMenusRepository } from "~/api/features/ListLatestMenus/abstractions.js";
import { CopySync } from "~/api/domain/CopySync.js";
import { ListStoredMenuRevisionsRepository } from "~/api/features/ListStoredMenuRevisions/abstractions.js";
import { SyncCopyInBuild } from "~/api/features/SyncCopyInBuild/abstractions.js";
import { MenuTreeHash } from "~/api/domain/MenuTreeHash.js";
import { MenuTree } from "~/api/domain/MenuTree.js";
import { RevisionTreeSearch } from "~/api/domain/RevisionTreeSearch.js";
import { StoredMenuReader } from "~/api/domain/StoredMenuReader.js";
import type { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuBuild } from "~/api/domain/NavigationMenuBuild.js";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSyncState } from "~/api/domain/NavigationMenuSyncState.js";

type IStatus = SyncGroupCopiesAbstraction.Output["status"];

interface IProgress {
    publishedById: Map<string, NavigationMenu>;
    publishedMenuIds: string[];
    statesById: Map<string, NavigationMenuSyncState>;
    latestById: Map<string, NavigationMenu>;
    // After a system write or publish the step never fails.
    wrote: boolean;
}

interface ISyncingCopy {
    record: NavigationMenuSettingsRecord;
    source: SyncCopyInBuild.Source;
    lastSyncedHash?: string;
    forcedAt?: string;
}

class SyncGroupCopiesImpl implements SyncGroupCopiesAbstraction.Interface {
    constructor(
        private readonly latestMenus: ListLatestMenusRepository.Interface,
        private readonly revisions: ListStoredMenuRevisionsRepository.Interface,
        private readonly syncCopy: SyncCopyInBuild.Interface
    ) {}

    async execute(
        input: SyncGroupCopiesAbstraction.Input
    ): Promise<Result<SyncGroupCopiesAbstraction.Output, NavigationMenuPersistenceError>> {
        const { groupKey, ownerToken, request } = input;
        const publishedEntries = input.published.map((menu): [string, NavigationMenu] => [
            menu.menuId,
            menu
        ]);
        const stateEntries = input.states.map((state): [string, NavigationMenuSyncState] => [
            state.menuId,
            state
        ]);
        const progress: IProgress = {
            publishedById: new Map(publishedEntries),
            publishedMenuIds: [],
            statesById: new Map(stateEntries),
            latestById: new Map(),
            wrote: false
        };

        const copies = input.records
            .filter(record => !!record.source && record.groupId === groupKey)
            .sort((a, b) => a.menuId.localeCompare(b.menuId));
        if (copies.length === 0) {
            const output = SyncGroupCopiesImpl.output("finished", progress);
            return Result.ok(output);
        }

        const copyMenuIds = copies.map(copy => copy.menuId);
        const latestResult = await this.latestMenus.execute(copyMenuIds);
        if (latestResult.isFail()) {
            return Result.fail(latestResult.error);
        }
        const latestMenusResult = StoredMenuReader.toMenus(latestResult.value);
        if (latestMenusResult.isFail()) {
            return Result.fail(latestMenusResult.error);
        }
        const latestEntries = latestMenusResult.value.map((menu): [string, NavigationMenu] => [
            menu.menuId,
            menu
        ]);
        const latestById = new Map(latestEntries);
        progress.latestById = new Map(latestById);

        const sourcesById = new Map<string, SyncCopyInBuild.Source>();
        for (const record of copies) {
            const sourceMenu = progress.publishedById.get(record.source ?? "");
            if (sourceMenu && !sourcesById.has(sourceMenu.menuId)) {
                const tree = MenuTree.toSourceTree(sourceMenu.tree);
                sourcesById.set(sourceMenu.menuId, {
                    menuId: sourceMenu.menuId,
                    tree,
                    hash: MenuTreeHash.from(tree).toString()
                });
            }
        }

        const syncingById = new Map<string, ISyncingCopy>();
        const remapById = new Map<string, SyncCopyInBuild.Remap>();
        for (const record of copies) {
            const source = sourcesById.get(record.source ?? "");
            if (!source) {
                continue;
            }
            const menuId = record.menuId;
            const forcedAt = CopySync.pendingSince(menuId, request?.syncRequestedAt, input.owner);
            const state = progress.statesById.get(menuId);
            const lastSyncedHash = CopySync.lastSyncedHash(record, state);
            if (forcedAt || (record.syncMode !== "manual" && source.hash !== lastSyncedHash)) {
                syncingById.set(menuId, { record, source, lastSyncedHash, forcedAt });
            }
            if (forcedAt || record.syncMode !== "manual") {
                const build = input.builds.find(item => item.menuId === menuId);
                const deadNodeIds = SyncGroupCopiesImpl.notLiveNodeIds(build);
                remapById.set(menuId, { source, deadNodeIds });
            }
        }

        // Every copy of a group has the group's root as its source, so one read serves them all.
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
            const revisionsResult = await this.revisions.execute(previousSourceId);
            if (revisionsResult.isFail()) {
                return Result.fail(revisionsResult.error);
            }
            const revisionMenusResult = StoredMenuReader.toMenus(revisionsResult.value);
            if (revisionMenusResult.isFail()) {
                return Result.fail(revisionMenusResult.error);
            }
            const treeHashes = Array.from(hashes);
            previousTrees = RevisionTreeSearch.byHashes(revisionMenusResult.value, treeHashes);
        }

        let owner = input.owner;
        // A copy an editor saved after the step's read: the step runs again.
        let unhandled = false;

        for (const record of copies) {
            const menuId = record.menuId;
            const latest = latestById.get(menuId);
            if (!latest) {
                continue;
            }
            const item = syncingById.get(menuId);
            let plan: SyncCopyInBuild.Plan | null = null;
            if (item) {
                let previousSourceTree: NavigationMenuNode[] | undefined;
                if (item.lastSyncedHash && item.source.menuId === previousSourceId) {
                    previousSourceTree = previousTrees.get(item.lastSyncedHash);
                }
                plan = { source: item.source, previousSourceTree, forcedAt: item.forcedAt };
            }
            const turnResult = await this.syncCopy.execute({
                groupKey,
                ownerToken,
                record,
                latest,
                published: progress.publishedById.get(menuId) ?? null,
                state: progress.statesById.get(menuId) ?? null,
                owner,
                plan,
                remap: remapById.get(menuId) ?? null,
                wroteBefore: progress.wrote
            });
            if (turnResult.isFail()) {
                return Result.fail(turnResult.error);
            }
            const turn = turnResult.value;
            progress.wrote = progress.wrote || turn.wrote;
            owner = turn.owner;
            progress.latestById.set(menuId, turn.latest);
            if (turn.published) {
                progress.publishedById.set(menuId, turn.published);
                progress.publishedMenuIds.push(menuId);
            }
            if (turn.status === "released" || turn.status === "continue") {
                const output = SyncGroupCopiesImpl.output(turn.status, progress);
                return Result.ok(output);
            }
            if (turn.status === "changed") {
                unhandled = true;
            }

            if (input.isCloseToTimeout()) {
                const output = SyncGroupCopiesImpl.output("continue", progress);
                return Result.ok(output);
            }
        }

        const finalStatus: IStatus = unhandled ? "continue" : "finished";
        const output = SyncGroupCopiesImpl.output(finalStatus, progress);
        return Result.ok(output);
    }

    private static notLiveNodeIds(build: NavigationMenuBuild | undefined): string[] {
        if (!build) {
            return [];
        }
        return Object.keys(build.nodeIssues).filter(nodeId =>
            build.nodeIssues[nodeId].some(issue => issue.code === "notLive")
        );
    }

    private static output(status: IStatus, progress: IProgress): SyncGroupCopiesAbstraction.Output {
        const published = Array.from(progress.publishedById.values());
        const latest = Array.from(progress.latestById.values());
        return {
            status,
            published,
            publishedMenuIds: progress.publishedMenuIds,
            latest
        };
    }
}

export const SyncGroupCopies = SyncGroupCopiesAbstraction.createImplementation({
    implementation: SyncGroupCopiesImpl,
    dependencies: [ListLatestMenusRepository, ListStoredMenuRevisionsRepository, SyncCopyInBuild]
});
