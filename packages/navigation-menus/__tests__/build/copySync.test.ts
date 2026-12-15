import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { Result } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { TaskResultStatus } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestPageNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestStrictNodeType } from "~tests/helpers/buildNodeTypes.js";
import { buildMapToLanguageFailure } from "~tests/helpers/buildNodeTypes.js";
import { buildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { resetBuildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { testDeadPageIds } from "~tests/helpers/buildNodeTypes.js";
import { testPageTranslations } from "~tests/helpers/buildNodeTypes.js";
import { publishLatest } from "~tests/helpers/menus.js";
import { tokenOf } from "~tests/helpers/menus.js";
import { runBuildTask } from "~/testing/index.js";
import { NoopTaskService } from "~/testing/index.js";
import type { RunBuildTaskOptions } from "~/testing/index.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { GroupRequestRepository } from "~/api/features/GroupRequests/abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import { SyncStateRepository } from "~/api/features/SyncStates/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { ListLatestMenusRepository } from "~/api/features/ListLatestMenus/abstractions.js";
import { ListPublishedMenusRepository } from "~/api/features/ListPublishedMenus/abstractions.js";
import { WriteMenuBySystemUseCase } from "~/api/features/WriteMenuBySystem/abstractions.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { CreateMenuCopyUseCase } from "~/api/features/CreateMenuCopy/abstractions.js";
import { UpdateMenuRepository } from "~/api/features/UpdateMenu/abstractions/index.js";
import { UpdateMenuUseCase } from "~/api/features/UpdateMenu/abstractions/index.js";
import { UnpublishMenuRepository } from "~/api/features/UnpublishMenu/abstractions/index.js";
import { DeleteMenuRevisionUseCase } from "~/api/features/DeleteMenuRevision/abstractions/index.js";
import { MenuRevisionTreesRepository } from "~/api/features/MenuRevisionTrees/abstractions.js";
import { MenuTreeHash } from "~/api/domain/MenuTreeHash.js";
import { NodeTextHash } from "~/api/domain/NodeTextHash.js";
import { GetMenuCopiesUseCase } from "~/api/features/GetMenuCopies/abstractions.js";
import { GetMenuSourceChangesUseCase } from "~/api/features/GetMenuSourceChanges/abstractions.js";
import { MenuTree } from "~/api/domain/MenuTree.js";
import type { BuildGroupTaskInput } from "~/api/features/BuildGroupTask/types.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuGroupOwnerPatch } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { NavigationMenuSyncStatePatch } from "~/api/domain/NavigationMenuSyncState.js";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSettingsStorageInput } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSyncMode } from "~/api/domain/NavigationMenuSettingsRecord.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NavigationMenuValidationError } from "~/api/domain/errors.js";

interface WriteFailures {
    /** While set, `WriteMenuBySystemUseCase` fails without writing. */
    enabled: boolean;
    /** While set, `WriteMenuBySystemUseCase` fails with a validation error without writing. */
    validation: boolean;
    /** Runs once, before the next `WriteMenuBySystemUseCase` write. */
    beforeNext: (() => Promise<void>) | null;
    /** The next `WriteMenuBySystemUseCase` write fails without writing, once. */
    once: boolean;
    /** `WriteMenuBySystemUseCase` calls. */
    calls: number;
}

const writeFailures: WriteFailures = {
    enabled: false,
    validation: false,
    beforeNext: null,
    once: false,
    calls: 0
};

class FailingWriteMenuBySystem implements WriteMenuBySystemUseCase.Interface {
    constructor(private readonly decoratee: WriteMenuBySystemUseCase.Interface) {}

    async execute(input: WriteMenuBySystemUseCase.Input) {
        writeFailures.calls++;
        const hook = writeFailures.beforeNext;
        if (hook) {
            writeFailures.beforeNext = null;
            await hook();
        }
        if (writeFailures.once) {
            writeFailures.once = false;
            return Result.fail(NavigationMenuPersistenceError.from(new Error("Write failed.")));
        }
        if (writeFailures.enabled) {
            return Result.fail(NavigationMenuPersistenceError.from(new Error("Write failed.")));
        }
        if (writeFailures.validation) {
            return Result.fail(new NavigationMenuValidationError("Too many nodes."));
        }
        return this.decoratee.execute(input);
    }
}

const FailingWriteMenuBySystemDecorator = WriteMenuBySystemUseCase.createDecorator({
    decorator: FailingWriteMenuBySystem,
    dependencies: []
});

interface LatestHooks {
    /** Runs once, before the next `ListLatestMenusRepository` read. */
    beforeNext: (() => Promise<void>) | null;
}

const latestHooks: LatestHooks = { beforeNext: null };

class HookedListLatestMenus implements ListLatestMenusRepository.Interface {
    constructor(private readonly decoratee: ListLatestMenusRepository.Interface) {}

    async execute(menuIds: string[]) {
        const hook = latestHooks.beforeNext;
        if (hook) {
            latestHooks.beforeNext = null;
            await hook();
        }
        return this.decoratee.execute(menuIds);
    }
}

const HookedListLatestMenusDecorator = ListLatestMenusRepository.createDecorator({
    decorator: HookedListLatestMenus,
    dependencies: []
});

interface ListLag {
    /** Records `listByGroup` still shows instead of the stored ones. */
    stale: NavigationMenuSettingsRecord[];
    /** Runs once, before the next `get`. */
    beforeGet: (() => Promise<void>) | null;
}

const listLag: ListLag = { stale: [], beforeGet: null };

class LaggingMenuSettingsRecords implements MenuSettingsRecordRepository.Interface {
    constructor(private readonly decoratee: MenuSettingsRecordRepository.Interface) {}

    async get(menuId: string) {
        const hook = listLag.beforeGet;
        if (hook) {
            listLag.beforeGet = null;
            await hook();
        }
        return this.decoratee.get(menuId);
    }

    getMany(menuIds: string[]) {
        return this.decoratee.getMany(menuIds);
    }

    async listByGroup(groupId: string) {
        const result = await this.decoratee.listByGroup(groupId);
        if (result.isFail()) {
            return result;
        }
        const stale = listLag.stale.filter(item => item.groupId === groupId);
        const staleIds = new Set(stale.map(item => item.menuId));
        return Result.ok([...result.value.filter(item => !staleIds.has(item.menuId)), ...stale]);
    }

    listByMenuIds(menuIds: string[]) {
        return this.decoratee.listByMenuIds(menuIds);
    }

    listByWatchIds(watchIds: string[]) {
        return this.decoratee.listByWatchIds(watchIds);
    }

    create(record: NavigationMenuSettingsRecord) {
        return this.decoratee.create(record);
    }

    update(menuId: string, patch: NavigationMenuSettingsStorageInput) {
        return this.decoratee.update(menuId, patch);
    }

    delete(menuId: string) {
        return this.decoratee.delete(menuId);
    }
}

const LaggingMenuSettingsRecordsDecorator = MenuSettingsRecordRepository.createDecorator({
    decorator: LaggingMenuSettingsRecords,
    dependencies: []
});

interface RevisionReads {
    count: number;
}

const revisionReads: RevisionReads = { count: 0 };

class CountingMenuRevisionTrees implements MenuRevisionTreesRepository.Interface {
    constructor(private readonly decoratee: MenuRevisionTreesRepository.Interface) {}

    findByTreeHashes(menuId: string, hashes: string[]) {
        revisionReads.count++;
        return this.decoratee.findByTreeHashes(menuId, hashes);
    }
}

const CountingMenuRevisionTreesDecorator = MenuRevisionTreesRepository.createDecorator({
    decorator: CountingMenuRevisionTrees,
    dependencies: []
});

interface SyncStateFailures {
    /** The next sync state patch carrying `pendingStamp` fails without writing, once. */
    pendingOnce: boolean;
}

const syncStateFailures: SyncStateFailures = { pendingOnce: false };

class FailingSyncStates implements SyncStateRepository.Interface {
    constructor(private readonly decoratee: SyncStateRepository.Interface) {}

    getMany(menuIds: string[]) {
        return this.decoratee.getMany(menuIds);
    }

    listByWatchIds(watchIds: string[]) {
        return this.decoratee.listByWatchIds(watchIds);
    }

    async update(menuId: string, patch: NavigationMenuSyncStatePatch) {
        if (syncStateFailures.pendingOnce && patch.pendingStamp) {
            syncStateFailures.pendingOnce = false;
            return Result.fail(NavigationMenuPersistenceError.from(new Error("State failed.")));
        }
        return this.decoratee.update(menuId, patch);
    }

    updateMany(menuIds: string[], patch: NavigationMenuSyncStatePatch) {
        return this.decoratee.updateMany(menuIds, patch);
    }

    deleteMany(menuIds: string[]) {
        return this.decoratee.deleteMany(menuIds);
    }
}

const FailingSyncStatesDecorator = SyncStateRepository.createDecorator({
    decorator: FailingSyncStates,
    dependencies: []
});

interface OwnerHooks {
    /** The next owner patch carrying `syncHandledAt` fails without writing, once. */
    handledOnce: boolean;
    /** Every owner patch, in order. */
    patches: NavigationMenuGroupOwnerPatch[];
}

const ownerHooks: OwnerHooks = { handledOnce: false, patches: [] };

class HookedGroupOwners implements GroupOwnerRepository.Interface {
    constructor(private readonly decoratee: GroupOwnerRepository.Interface) {}

    get(groupKey: string) {
        return this.decoratee.get(groupKey);
    }

    getMany(groupKeys: string[]) {
        return this.decoratee.getMany(groupKeys);
    }

    async update(
        groupKey: string,
        patch: NavigationMenuGroupOwnerPatch,
        expectedOwnerToken?: string
    ) {
        ownerHooks.patches.push(patch);
        if (ownerHooks.handledOnce && patch.syncHandledAt) {
            ownerHooks.handledOnce = false;
            return Result.fail(NavigationMenuPersistenceError.from(new Error("Owner failed.")));
        }
        return this.decoratee.update(groupKey, patch, expectedOwnerToken);
    }
}

const HookedGroupOwnersDecorator = GroupOwnerRepository.createDecorator({
    decorator: HookedGroupOwners,
    dependencies: []
});

const rootTree: NavigationMenuNode[] = [
    {
        id: "node-aaaaaa",
        type: "testPage",
        title: "About",
        data: { pageId: "page-1" },
        extensions: {},
        children: []
    },
    {
        id: "node-bbbbbb",
        type: "testLink",
        title: "Home",
        data: { url: "/home", ref: "home" },
        extensions: {},
        children: []
    }
];

const setup = async () => {
    const { container } = await useHandler({
        register: c => {
            c.register(TestLinkNodeType);
            c.register(TestPageNodeType);
            c.register(TestStrictNodeType);
            c.registerDecorator(FailingWriteMenuBySystemDecorator);
            c.registerDecorator(HookedListLatestMenusDecorator);
            c.registerDecorator(LaggingMenuSettingsRecordsDecorator);
            c.registerDecorator(CountingMenuRevisionTreesDecorator);
            c.registerDecorator(FailingSyncStatesDecorator);
            c.registerDecorator(HookedGroupOwnersDecorator);
        }
    }).handle();
    const root = (
        await container
            .resolve(CreateMenuUseCase)
            .execute({ title: "Main", slug: "main", language: "en", tree: rootTree })
    ).value!.menu;
    await publishLatest(container, root.menuId);
    return {
        container: container as Container,
        root,
        groupId: root.menuId,
        trigger: container.resolve(TriggerGroupBuild),
        requests: container.resolve(GroupRequestRepository),
        owners: container.resolve(GroupOwnerRepository),
        builds: container.resolve(MenuBuildRepository),
        syncStates: container.resolve(SyncStateRepository),
        records: container.resolve(MenuSettingsRecordRepository),
        latestMenus: container.resolve(ListLatestMenusRepository),
        publishedMenus: container.resolve(ListPublishedMenusRepository),
        tasks: container.resolve(TaskService) as unknown as NoopTaskService
    };
};

type Context = Awaited<ReturnType<typeof setup>>;

const createClone = async (
    ctx: Context,
    syncMode: NavigationMenuSyncMode,
    language = "de"
): Promise<NavigationMenu> => {
    const result = await ctx.container
        .resolve(CreateMenuCopyUseCase)
        .execute({ menuId: ctx.root.menuId, language, syncMode });
    expect(result.isOk()).toBe(true);
    return result.value!.menu;
};

/** Runs the last started task. */
const runLastTask = async (ctx: Context, options: Omit<RunBuildTaskOptions, "input"> = {}) => {
    const input = ctx.tasks.triggered[ctx.tasks.triggered.length - 1].input as BuildGroupTaskInput;
    return runBuildTask(ctx.container, { input, ...options });
};

/** Triggers a build of the group and runs the last started task. */
const build = async (ctx: Context, options: Omit<RunBuildTaskOptions, "input"> = {}) => {
    const triggered = await ctx.trigger.execute({ groupKeys: [ctx.groupId] });
    expect(triggered.isOk()).toBe(true);
    return runLastTask(ctx, options);
};

const latestOf = async (ctx: Context, menuId: string): Promise<NavigationMenu> =>
    (await ctx.latestMenus.execute([menuId])).value![0];

const publishedOf = async (ctx: Context, menuId: string): Promise<NavigationMenu | null> =>
    (await ctx.publishedMenus.execute([menuId])).value![0] ?? null;

const copyBuildOf = async (ctx: Context) =>
    (await ctx.builds.get({ slug: "main", language: "de" })).value;

const withoutFlags = (tree: NavigationMenuNode[]): NavigationMenuNode[] =>
    tree.map(node => ({
        ...node,
        needsTranslation: false,
        children: withoutFlags(node.children)
    }));

/** The copy's titles, flags cleared. */
const translated = (
    tree: NavigationMenuNode[],
    titles: Record<string, string>
): NavigationMenuNode[] =>
    tree.map(node => ({
        ...node,
        title: Object.hasOwn(titles, node.id) ? titles[node.id] : node.title,
        needsTranslation: false,
        children: translated(node.children, titles)
    }));

const saveTree = async (ctx: Context, menuId: string, tree: NavigationMenuNode[]) => {
    const saved = await ctx.container.resolve(UpdateMenuUseCase).execute({
        menuId,
        token: await tokenOf(ctx.container, menuId),
        tree
    });
    expect(saved.isOk()).toBe(true);
    return saved.value!;
};

/** "About" renamed, "Contact" added. */
const changedRootTree: NavigationMenuNode[] = [
    { ...rootTree[0], title: "About us" },
    rootTree[1],
    {
        id: "node-cccccc",
        type: "testLink",
        title: "Contact",
        data: { url: "/contact", ref: "contact" },
        extensions: {},
        children: []
    }
];

/** Saves and publishes the root with `changedRootTree`, without a build. */
const publishRootChange = async (ctx: Context) => {
    await saveTree(ctx, ctx.root.menuId, changedRootTree);
    await publishLatest(ctx.container, ctx.root.menuId);
};

const rootSourceHash = async (ctx: Context): Promise<string> =>
    MenuTreeHash.from(MenuTree.toSourceTree((await publishedOf(ctx, ctx.root.menuId))!.tree)).toString();

const stateOf = async (ctx: Context, menuId: string) =>
    (await ctx.syncStates.getMany([menuId])).value![0];

/** Close to timeout on the given check only (1-based). */
const closeOnCheck = (check: number) => {
    let checks = 0;
    return () => {
        checks++;
        return checks === check;
    };
};

describe("SyncGroupCopies: state, adopt, publish", () => {
    beforeEach(() => {
        resetBuildNodeTypeCalls();
        testPageTranslations["page-1"] = { de: "page-1-de" };
        writeFailures.enabled = false;
        writeFailures.validation = false;
        writeFailures.beforeNext = null;
        latestHooks.beforeNext = null;
        listLag.stale = [];
        listLag.beforeGet = null;
    });

    it("re-reads the latest revision of a `publishWhenTranslated` copy before publishing it", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "publishWhenTranslated");
        await build(ctx);
        const stamped = await latestOf(ctx, copy.menuId);
        await saveTree(ctx, copy.menuId, withoutFlags(stamped.tree));

        // A flag comes back after the step read the copy, before it publishes.
        listLag.beforeGet = async () => {
            const flagged = (await latestOf(ctx, copy.menuId)).tree.map(node =>
                node.id === "node-aaaaaa" ? { ...node, needsTranslation: true } : node
            );
            const written = await ctx.container
                .resolve(UpdateMenuRepository)
                .execute({ menuId: copy.menuId, tree: flagged });
            expect(written.isOk()).toBe(true);
        };
        await runLastTask(ctx);

        expect(listLag.beforeGet).toBeNull();
        expect(await publishedOf(ctx, copy.menuId)).toBeNull();
    });

    it("publishes a `publish` clone with source-language text in the first build", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "publish");
        const record = (await ctx.records.get(copy.menuId)).value!;

        const responses = await build(ctx);
        expect(responses.map(r => r.status)).toEqual([TaskResultStatus.DONE]);

        const latest = await latestOf(ctx, copy.menuId);
        const published = await publishedOf(ctx, copy.menuId);
        expect(published?.id).toBe(latest.id);
        expect(published!.tree.map(node => node.title)).toEqual(["About", "Home"]);
        expect(latest.systemStamp).toBeTruthy();

        const copyBuild = await copyBuildOf(ctx);
        expect(copyBuild?.menuId).toBe(copy.menuId);
        const rootBuild = (await ctx.builds.get({ slug: "main", language: "en" })).value!;
        expect(copyBuild!.resolvedTree.map(node => node.title)).toEqual(
            rootBuild.resolvedTree.map(node => node.title)
        );

        const [state] = (await ctx.syncStates.getMany([copy.menuId])).value!;
        expect(state.lastSyncedSourceHash).toBe(record.clonedSourceHash);
        expect(state.pendingStamp).toBe(latest.systemStamp);
        expect(state.nextStamp).toBeUndefined();
        expect(state.adoptHandledAt).toBe(record.adoptRequestedAt);

        const owner = (await ctx.owners.get(ctx.groupId)).value!;
        expect(owner.syncErrors).toEqual({});
    });

    it("keeps a `publishWhenTranslated` clone with flags offline and publishes it once an editor save clears them", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "publishWhenTranslated");

        await build(ctx);
        expect(await publishedOf(ctx, copy.menuId)).toBeNull();
        expect(await copyBuildOf(ctx)).toBeNull();
        const stamped = await latestOf(ctx, copy.menuId);
        expect(stamped.systemStamp).toBeTruthy();

        const saved = await ctx.container.resolve(UpdateMenuUseCase).execute({
            menuId: copy.menuId,
            token: await tokenOf(ctx.container, copy.menuId),
            tree: withoutFlags(stamped.tree)
        });
        expect(saved.isOk()).toBe(true);
        const triggered = ctx.tasks.triggered[ctx.tasks.triggered.length - 1];
        const triggeredInput = triggered.input as BuildGroupTaskInput;
        expect(triggeredInput.groupKey).toBe(ctx.groupId);

        await runBuildTask(ctx.container, { input: triggeredInput });

        const latest = await latestOf(ctx, copy.menuId);
        expect((await publishedOf(ctx, copy.menuId))?.id).toBe(latest.id);
        expect(latest.systemStamp).toBe(stamped.systemStamp);
        expect((await copyBuildOf(ctx))?.menuId).toBe(copy.menuId);
    });

    it("never publishes a `draft` clone", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "draft");

        await build(ctx);
        await build(ctx);

        expect(await publishedOf(ctx, copy.menuId)).toBeNull();
        expect((await latestOf(ctx, copy.menuId)).systemStamp).toBeNull();
        const record = (await ctx.records.get(copy.menuId)).value!;
        const [state] = (await ctx.syncStates.getMany([copy.menuId])).value!;
        expect(state.lastSyncedSourceHash).toBe(record.clonedSourceHash);
        expect(state.pendingStamp).toBeUndefined();
    });

    it("adopts a locked latest revision of a `publish` copy into a new revision", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "draft");
        await build(ctx);
        await publishLatest(ctx.container, copy.menuId);
        const before = await latestOf(ctx, copy.menuId);
        expect(before.locked).toBe(true);

        await ctx.records.update(copy.menuId, {
            syncMode: "publish",
            adoptRequestedAt: new Date().toISOString()
        });
        await build(ctx);

        const latest = await latestOf(ctx, copy.menuId);
        expect(latest.version).toBe(before.version + 1);
        expect(latest.systemStamp).toBeTruthy();
        expect((await publishedOf(ctx, copy.menuId))?.id).toBe(latest.id);
    });

    it("records the last system write of a synced `draft` copy and not an editor save after it", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "draft");
        await build(ctx);
        await publishRootChange(ctx);
        await build(ctx);

        const synced = await latestOf(ctx, copy.menuId);
        expect(synced.tree).toHaveLength(3);
        const syncedState = await stateOf(ctx, copy.menuId);
        expect(syncedState.systemSavedOn).toBe(synced.savedOn);
        expect(syncedState.systemWrites[synced.id]).toBe(synced.savedOn);

        await saveTree(ctx, copy.menuId, withoutFlags(synced.tree));

        const edited = await latestOf(ctx, copy.menuId);
        expect(edited.savedOn).not.toBe(synced.savedOn);
        const editedState = await stateOf(ctx, copy.menuId);
        expect(editedState.systemSavedOn).toBe(synced.savedOn);
        expect(editedState.systemWrites[synced.id]).toBe(synced.savedOn);
    });

    it("records the stamp-only write of an adopt as the last system write", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "draft");
        await build(ctx);
        await publishLatest(ctx.container, copy.menuId);
        const before = await latestOf(ctx, copy.menuId);
        const stateBefore = await stateOf(ctx, copy.menuId);

        await ctx.records.update(copy.menuId, {
            syncMode: "publish",
            adoptRequestedAt: new Date().toISOString()
        });
        await build(ctx);

        const latest = await latestOf(ctx, copy.menuId);
        expect(latest.version).toBe(before.version + 1);
        const state = await stateOf(ctx, copy.menuId);
        expect(state.systemSavedOn).toBe(latest.savedOn);
        expect(state.systemSavedOn).not.toBe(stateBefore.systemSavedOn);
    });

    it("adds no group request with a system publish", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "publish");
        const requestBefore = (await ctx.requests.get(ctx.groupId)).value!.requestId;
        const tasksBefore = ctx.tasks.triggered.length;
        const input = ctx.tasks.triggered[tasksBefore - 1].input as BuildGroupTaskInput;

        await runBuildTask(ctx.container, { input });

        expect((await publishedOf(ctx, copy.menuId))?.menuId).toBe(copy.menuId);
        expect((await ctx.requests.get(ctx.groupId)).value!.requestId).toBe(requestBefore);
        expect(ctx.tasks.triggered.length).toBe(tasksBefore);
    });

    it("rejects an editor token loaded before a system publish that wrote no stamp, with cause `publish`", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "publishWhenTranslated");
        await build(ctx);

        const update = ctx.container.resolve(UpdateMenuUseCase);
        const stamped = await latestOf(ctx, copy.menuId);
        const saved = await update.execute({
            menuId: copy.menuId,
            token: await tokenOf(ctx.container, copy.menuId),
            tree: withoutFlags(stamped.tree)
        });
        expect(saved.isOk()).toBe(true);
        const token = saved.value!.token;

        await build(ctx);
        expect((await latestOf(ctx, copy.menuId)).systemStamp).toBe(token.systemStamp);
        expect((await publishedOf(ctx, copy.menuId))?.menuId).toBe(copy.menuId);

        const stale = await update.execute({ menuId: copy.menuId, token, title: "Changed" });
        expect(stale.isFail()).toBe(true);
        expect(stale.error!.code).toBe("NavigationMenus/Menu/Stale");
        expect(stale.error!.data).toEqual({ cause: "publish" });
    });

    it("rebuilds a copy built in an earlier iteration and then published by the step", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "draft");
        await build(ctx);
        await publishLatest(ctx.container, copy.menuId);
        resetBuildNodeTypeCalls();
        testPageTranslations["page-1"] = { de: "page-1-de" };

        // Checks: the step after the copy (1), the two menu builds (2, 3).
        const responses = await build(ctx, {
            isCloseToTimeout: closeOnCheck(3),
            beforeIteration: async () => {
                await ctx.records.update(copy.menuId, {
                    syncMode: "publish",
                    adoptRequestedAt: new Date().toISOString()
                });
            }
        });
        expect(responses.map(r => r.status)).toEqual([
            TaskResultStatus.CONTINUE,
            TaskResultStatus.DONE
        ]);

        const latest = await latestOf(ctx, copy.menuId);
        expect(latest.version).toBe(2);
        expect((await publishedOf(ctx, copy.menuId))?.id).toBe(latest.id);
        // Root and copy in the first iteration, the copy again in the second.
        expect(buildNodeTypeCalls.resolve.testPage).toHaveLength(3);
    });

    it("writes nothing new when the pass runs again", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "publish");
        await build(ctx);
        const latest = await latestOf(ctx, copy.menuId);
        const published = await publishedOf(ctx, copy.menuId);
        const [state] = (await ctx.syncStates.getMany([copy.menuId])).value!;
        // The first build adopted and published the copy.
        expect(published?.id).toBe(latest.id);
        expect(state.adoptHandledAt).toBeTruthy();
        expect(state.pendingStamp).toBe(latest.systemStamp);

        await build(ctx);

        const latestAfter = await latestOf(ctx, copy.menuId);
        expect(latestAfter.id).toBe(latest.id);
        expect(latestAfter.savedOn).toBe(latest.savedOn);
        expect(latestAfter.systemStamp).toBe(latest.systemStamp);
        expect((await publishedOf(ctx, copy.menuId))?.id).toBe(published?.id);
        const [stateAfter] = (await ctx.syncStates.getMany([copy.menuId])).value!;
        expect(stateAfter).toEqual(state);
    });

    it("records a failed system write in `syncErrors`, builds the root and clears the error later", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "publish");
        writeFailures.enabled = true;

        const responses = await build(ctx);
        expect(responses.map(r => r.status)).toEqual([TaskResultStatus.DONE]);

        expect(await publishedOf(ctx, copy.menuId)).toBeNull();
        expect((await ctx.builds.get({ slug: "main", language: "en" })).value?.menuId).toBe(
            ctx.root.menuId
        );
        const owner = (await ctx.owners.get(ctx.groupId)).value!;
        expect(owner.syncErrors[copy.menuId].message).toBe("Write failed.");
        const [state] = (await ctx.syncStates.getMany([copy.menuId])).value!;
        expect(state.adoptHandledAt).toBeUndefined();

        writeFailures.enabled = false;
        await build(ctx);

        expect((await publishedOf(ctx, copy.menuId))?.menuId).toBe(copy.menuId);
        expect((await ctx.owners.get(ctx.groupId)).value!.syncErrors).toEqual({});
    });

    it("does not publish a copy switched to `draft` that the list still shows as `publish`", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "publish");
        const listed = (await ctx.records.get(copy.menuId)).value!;
        await ctx.records.update(copy.menuId, { syncMode: "draft" });
        listLag.stale = [listed];

        await build(ctx);

        expect((await latestOf(ctx, copy.menuId)).systemStamp).toBeNull();
        expect(await publishedOf(ctx, copy.menuId)).toBeNull();
        expect(await copyBuildOf(ctx)).toBeNull();
    });

    it("does not publish a copy switched to `draft` between the step's read and its publish", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "publish");
        latestHooks.beforeNext = async () => {
            await ctx.records.update(copy.menuId, { syncMode: "draft" });
        };

        await build(ctx);

        expect(latestHooks.beforeNext).toBeNull();
        // The step still saw `publish`: it adopted, then the re-read record stopped the publish.
        expect((await latestOf(ctx, copy.menuId)).systemStamp).toBeTruthy();
        expect(await publishedOf(ctx, copy.menuId)).toBeNull();
        expect(await copyBuildOf(ctx)).toBeNull();
    });
});

describe("SyncGroupCopies: sync and forced sync", () => {
    beforeEach(() => {
        resetBuildNodeTypeCalls();
        testPageTranslations["page-1"] = { de: "page-1-de" };
        writeFailures.enabled = false;
        writeFailures.validation = false;
        writeFailures.beforeNext = null;
        latestHooks.beforeNext = null;
        listLag.stale = [];
        listLag.beforeGet = null;
        revisionReads.count = 0;
    });

    it("syncs a published root change into a `publish` copy, keeps its translations and publishes it", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "publish");
        await build(ctx);
        const adopted = await latestOf(ctx, copy.menuId);
        await saveTree(
            ctx,
            copy.menuId,
            translated(adopted.tree, { "node-aaaaaa": "Über", "node-bbbbbb": "Startseite" })
        );

        await publishRootChange(ctx);
        await build(ctx);

        const latest = await latestOf(ctx, copy.menuId);
        expect((await publishedOf(ctx, copy.menuId))?.id).toBe(latest.id);
        const [about, home, contact] = latest.tree;
        expect(about).toMatchObject({
            id: "node-aaaaaa",
            title: "Über",
            data: { pageId: "page-1-de" },
            needsTranslation: true,
            sourceTitleBefore: "About"
        });
        expect(home.title).toBe("Startseite");
        expect(home.needsTranslation).toBeFalsy();
        expect(contact).toMatchObject({
            sourceNodeId: "node-cccccc",
            title: "Contact",
            needsTranslation: true
        });
        expect(latest.tree).toHaveLength(3);

        const state = await stateOf(ctx, copy.menuId);
        expect(state.lastSyncedSourceHash).toBe(await rootSourceHash(ctx));
        expect(state.pendingStamp).toBe(latest.systemStamp);
        expect((await ctx.owners.get(ctx.groupId)).value!.syncErrors).toEqual({});
    });

    it("an untranslated node renamed in the root follows the new title", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "publish");
        await build(ctx);

        await publishRootChange(ctx);
        await build(ctx);

        const latest = await latestOf(ctx, copy.menuId);
        expect(latest.version).toBe(2);
        expect((await publishedOf(ctx, copy.menuId))?.id).toBe(latest.id);
        const [about] = latest.tree;
        expect(about).toMatchObject({
            id: "node-aaaaaa",
            title: "About us",
            needsTranslation: true,
            sourceTitleBefore: "About",
            changedBySync: true,
            sourceTextHash: NodeTextHash.from(changedRootTree[0], []).toString()
        });

        const copies = await ctx.container.resolve(GetMenuCopiesUseCase).execute(ctx.root.menuId);
        expect(copies.isOk()).toBe(true);
        expect(copies.value!.copies[0].sourceHasChanges).toBe(false);
        const changes = await ctx.container
            .resolve(GetMenuSourceChangesUseCase)
            .execute(copy.menuId);
        expect(changes.isOk()).toBe(true);
        expect(changes.value).toEqual([]);
    });

    it("an untranslated node of a `publishWhenTranslated` copy follows the new title and stays offline", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "publishWhenTranslated");
        await build(ctx);
        expect(await publishedOf(ctx, copy.menuId)).toBeNull();

        await publishRootChange(ctx);
        await build(ctx);

        const latest = await latestOf(ctx, copy.menuId);
        const [about] = latest.tree;
        expect(about).toMatchObject({
            id: "node-aaaaaa",
            title: "About us",
            needsTranslation: true,
            sourceTitleBefore: "About",
            changedBySync: true
        });
        expect(await publishedOf(ctx, copy.menuId)).toBeNull();
        expect(await copyBuildOf(ctx)).toBeNull();
    });

    it("flags a renamed node without the old title when the root revision it synced from is gone", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "publish");
        await build(ctx);

        await publishRootChange(ctx);
        const deleted = await ctx.container.resolve(DeleteMenuRevisionUseCase).execute(ctx.root.id);
        expect(deleted.isOk()).toBe(true);
        await build(ctx);

        const latest = await latestOf(ctx, copy.menuId);
        expect(latest.tree[0].id).toBe("node-aaaaaa");
        expect(latest.tree[0].needsTranslation).toBe(true);
        expect(latest.tree[0].sourceTitleBefore).toBeUndefined();
        expect((await stateOf(ctx, copy.menuId)).lastSyncedSourceHash).toBe(
            await rootSourceHash(ctx)
        );
    });

    it("syncs a live `publishWhenTranslated` copy into its draft and keeps it as it was live", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "publishWhenTranslated");
        await build(ctx);
        await saveTree(ctx, copy.menuId, withoutFlags((await latestOf(ctx, copy.menuId)).tree));
        await runLastTask(ctx);
        const live = (await publishedOf(ctx, copy.menuId))!;
        expect(live).not.toBeNull();

        await publishRootChange(ctx);
        await build(ctx);

        const latest = await latestOf(ctx, copy.menuId);
        expect(latest.id).not.toBe(live.id);
        expect(latest.tree.map(node => node.sourceNodeId)).toEqual([
            "node-aaaaaa",
            "node-bbbbbb",
            "node-cccccc"
        ]);
        const published = (await publishedOf(ctx, copy.menuId))!;
        expect(published.id).toBe(live.id);
        expect(published.tree).toHaveLength(2);
    });

    it("keeps watching a live copy's unpublished synced draft after the build in the same pass", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "publishWhenTranslated");
        await build(ctx);
        await saveTree(ctx, copy.menuId, withoutFlags((await latestOf(ctx, copy.menuId)).tree));
        await runLastTask(ctx);
        expect(await publishedOf(ctx, copy.menuId)).not.toBeNull();

        await publishRootChange(ctx);
        await build(ctx);

        // The draft with "Contact" is flagged and not published; the build keeps its ids.
        expect((await publishedOf(ctx, copy.menuId))!.tree).toHaveLength(2);
        const state = await stateOf(ctx, copy.menuId);
        expect(state.systemWatchIds).toEqual(
            expect.arrayContaining(["testPage:page-1-de", "testLink:home", "testLink:contact"])
        );
    });

    it("replaces the watch ids of a copy without a build with the tree the sync wrote", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "draft");
        await build(ctx);
        await publishRootChange(ctx);
        await build(ctx);
        expect((await stateOf(ctx, copy.menuId)).systemWatchIds).toContain("testLink:contact");

        // "Contact" removed from the root again.
        await saveTree(ctx, ctx.root.menuId, rootTree);
        await publishLatest(ctx.container, ctx.root.menuId);
        await build(ctx);

        expect((await latestOf(ctx, copy.menuId)).tree).toHaveLength(2);
        expect(await copyBuildOf(ctx)).toBeNull();
        const state = await stateOf(ctx, copy.menuId);
        expect(state.systemWatchIds).not.toContain("testLink:contact");
        expect(state.systemWatchIds).toContain("testLink:home");
    });

    it("leaves a `manual` copy alone until a sync is requested, then syncs it into its draft", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "manual");
        await build(ctx);
        const before = await latestOf(ctx, copy.menuId);
        const record = (await ctx.records.get(copy.menuId)).value!;

        await publishRootChange(ctx);
        await build(ctx);

        const untouched = await latestOf(ctx, copy.menuId);
        expect(untouched.savedOn).toBe(before.savedOn);
        expect(untouched.tree).toEqual(before.tree);
        expect((await stateOf(ctx, copy.menuId)).lastSyncedSourceHash).toBe(
            record.clonedSourceHash
        );

        const triggered = await ctx.trigger.execute({
            groupKeys: [ctx.groupId],
            syncRequestedMenuIds: [copy.menuId]
        });
        expect(triggered.isOk()).toBe(true);
        const requestedAt = (await ctx.requests.get(ctx.groupId)).value!.syncRequestedAt[
            copy.menuId
        ];
        expect(requestedAt).toBeTruthy();
        await runLastTask(ctx);

        const latest = await latestOf(ctx, copy.menuId);
        expect(latest.tree.map(node => node.sourceNodeId)).toEqual([
            "node-aaaaaa",
            "node-bbbbbb",
            "node-cccccc"
        ]);
        expect(await publishedOf(ctx, copy.menuId)).toBeNull();
        const state = await stateOf(ctx, copy.menuId);
        expect(state.lastSyncedSourceHash).toBe(await rootSourceHash(ctx));
        expect(state.pendingStamp).toBeUndefined();
        expect(state.systemWatchIds).toContain("testLink:contact");
        const owner = (await ctx.owners.get(ctx.groupId)).value!;
        expect(owner.syncHandledAt[copy.menuId]).toBe(requestedAt);
    });

    it("keeps a forced sync pending while the root has no published revision", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "manual");
        await build(ctx);
        const before = await latestOf(ctx, copy.menuId);
        const rootPublished = (await publishedOf(ctx, ctx.root.menuId))!;
        const unpublished = await ctx.container
            .resolve(UnpublishMenuRepository)
            .execute({ revisionId: rootPublished.id });
        expect(unpublished.isOk()).toBe(true);

        const triggered = await ctx.trigger.execute({
            groupKeys: [ctx.groupId],
            syncRequestedMenuIds: [copy.menuId]
        });
        expect(triggered.isOk()).toBe(true);
        await runLastTask(ctx);

        expect((await latestOf(ctx, copy.menuId)).savedOn).toBe(before.savedOn);
        const owner = (await ctx.owners.get(ctx.groupId)).value!;
        expect(Object.hasOwn(owner.syncHandledAt, copy.menuId)).toBe(false);
        expect(owner.syncErrors).toEqual({});
    });

    it("reads the root's revisions once for two syncing copies", async () => {
        const ctx = await setup();
        const german = await createClone(ctx, "publish");
        const french = await createClone(ctx, "publish", "fr");
        await build(ctx);
        revisionReads.count = 0;

        await publishRootChange(ctx);
        await build(ctx);

        expect(revisionReads.count).toBe(1);
        const hash = await rootSourceHash(ctx);
        for (const copy of [german, french]) {
            const latest = await latestOf(ctx, copy.menuId);
            expect(latest.tree).toHaveLength(3);
            expect((await stateOf(ctx, copy.menuId)).lastSyncedSourceHash).toBe(hash);
        }
    });

    it("keeps an editor save made between the step's read and its write and syncs on top of it", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "draft");
        await build(ctx);
        await publishRootChange(ctx);

        writeFailures.beforeNext = async () => {
            const current = await latestOf(ctx, copy.menuId);
            await saveTree(
                ctx,
                copy.menuId,
                translated(current.tree, { "node-bbbbbb": "Startseite" })
            );
        };
        const responses = await build(ctx);

        expect(writeFailures.beforeNext).toBeNull();
        expect(responses.map(r => r.status)).toEqual([
            TaskResultStatus.CONTINUE,
            TaskResultStatus.DONE
        ]);
        const latest = await latestOf(ctx, copy.menuId);
        expect(latest.tree.map(node => node.sourceNodeId)).toEqual([
            "node-aaaaaa",
            "node-bbbbbb",
            "node-cccccc"
        ]);
        expect(latest.tree[1].title).toBe("Startseite");
        expect((await stateOf(ctx, copy.menuId)).lastSyncedSourceHash).toBe(
            await rootSourceHash(ctx)
        );
        expect((await ctx.owners.get(ctx.groupId)).value!.syncErrors).toEqual({});
    });

    it("rejects an editor token loaded before the sync with cause `sync`", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "draft");
        await build(ctx);
        const token = await tokenOf(ctx.container, copy.menuId);

        await publishRootChange(ctx);
        await build(ctx);
        expect((await latestOf(ctx, copy.menuId)).tree).toHaveLength(3);

        const stale = await ctx.container
            .resolve(UpdateMenuUseCase)
            .execute({ menuId: copy.menuId, token, title: "Changed" });
        expect(stale.isFail()).toBe(true);
        expect(stale.error!.code).toBe("NavigationMenus/Menu/Stale");
        expect(stale.error!.data).toEqual({ cause: "sync" });
    });

    it("records a failed language mapping in `syncErrors` and writes nothing", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "draft");
        await build(ctx);
        const before = await latestOf(ctx, copy.menuId);
        const record = (await ctx.records.get(copy.menuId)).value!;

        await publishRootChange(ctx);
        buildMapToLanguageFailure.enabled = true;
        const responses = await build(ctx);
        expect(responses.map(r => r.status)).toEqual([TaskResultStatus.DONE]);

        expect((await latestOf(ctx, copy.menuId)).savedOn).toBe(before.savedOn);
        expect((await stateOf(ctx, copy.menuId)).lastSyncedSourceHash).toBe(
            record.clonedSourceHash
        );
        const owner = (await ctx.owners.get(ctx.groupId)).value!;
        expect(owner.syncErrors[copy.menuId]).toBeDefined();
    });

    it("records a sync write rejected by validation in `syncErrors` and keeps the hash", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "draft");
        await build(ctx);
        const record = (await ctx.records.get(copy.menuId)).value!;

        await publishRootChange(ctx);
        writeFailures.validation = true;
        const responses = await build(ctx);
        expect(responses.map(r => r.status)).toEqual([TaskResultStatus.DONE]);

        expect((await stateOf(ctx, copy.menuId)).lastSyncedSourceHash).toBe(
            record.clonedSourceHash
        );
        const owner = (await ctx.owners.get(ctx.groupId)).value!;
        expect(owner.syncErrors[copy.menuId].message).toBe("Too many nodes.");
        expect((await ctx.builds.get({ slug: "main", language: "en" })).value?.menuId).toBe(
            ctx.root.menuId
        );
    });
});

/** "Home" points to a new URL; no flag in the copy. */
const movedHomeRootTree: NavigationMenuNode[] = [
    rootTree[0],
    { ...rootTree[1], data: { url: "/start", ref: "home" } }
];

describe("SyncGroupCopies: re-map and interrupted writes", () => {
    beforeEach(() => {
        resetBuildNodeTypeCalls();
        testPageTranslations["page-1"] = { de: "page-1-de" };
        writeFailures.enabled = false;
        writeFailures.validation = false;
        writeFailures.beforeNext = null;
        writeFailures.once = false;
        writeFailures.calls = 0;
        latestHooks.beforeNext = null;
        listLag.stale = [];
        listLag.beforeGet = null;
        revisionReads.count = 0;
        syncStateFailures.pendingOnce = false;
        ownerHooks.handledOnce = false;
        ownerHooks.patches = [];
    });

    it("re-maps a `missingTranslation` node of a `draft` copy once its translation is published", async () => {
        delete testPageTranslations["page-1"];
        const ctx = await setup();
        const copy = await createClone(ctx, "draft");
        await build(ctx);
        const before = await latestOf(ctx, copy.menuId);
        expect(before.tree[0].missingTranslation).toBe(true);

        testPageTranslations["page-1"] = { de: "page-1-de" };
        buildNodeTypeCalls.mapToLanguage = {};
        await build(ctx);

        // One mapping call, for the candidate only.
        expect(buildNodeTypeCalls.mapToLanguage.testPage).toEqual([["node-aaaaaa"]]);
        const latest = await latestOf(ctx, copy.menuId);
        expect(latest.tree[0]).toMatchObject({
            id: "node-aaaaaa",
            data: { pageId: "page-1-de" },
            changedBySync: true
        });
        expect(latest.tree[0].missingTranslation).toBeUndefined();
        expect(latest.tree[1]).toEqual(before.tree[1]);
        expect(await publishedOf(ctx, copy.menuId)).toBeNull();
        expect((await stateOf(ctx, copy.menuId)).systemWatchIds).toContain("testPage:page-1-de");
        expect((await ctx.owners.get(ctx.groupId)).value!.syncErrors).toEqual({});
    });

    it("maps a dead node, writes nothing without a new equivalent, and re-maps it once one exists", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "draft");
        await build(ctx);
        await publishLatest(ctx.container, copy.menuId);
        testDeadPageIds.add("page-1-de");
        delete testPageTranslations["page-1"];
        await build(ctx);
        expect((await copyBuildOf(ctx))!.nodeIssues["node-aaaaaa"]).toEqual([{ code: "notLive" }]);
        const before = await latestOf(ctx, copy.menuId);
        const stateBefore = await stateOf(ctx, copy.menuId);
        writeFailures.calls = 0;
        buildNodeTypeCalls.mapToLanguage = {};

        await build(ctx);
        await build(ctx);

        // One mapping call per build, for the dead node's source node.
        expect(buildNodeTypeCalls.mapToLanguage.testPage).toEqual([
            ["node-aaaaaa"],
            ["node-aaaaaa"]
        ]);
        expect(writeFailures.calls).toBe(0);
        const latest = await latestOf(ctx, copy.menuId);
        expect(latest.id).toBe(before.id);
        expect(latest.savedOn).toBe(before.savedOn);
        expect(await stateOf(ctx, copy.menuId)).toEqual(stateBefore);

        testPageTranslations["page-1"] = { de: "page-1-de-new" };
        await build(ctx);

        const remapped = await latestOf(ctx, copy.menuId);
        expect(remapped.tree[0]).toMatchObject({
            id: "node-aaaaaa",
            data: { pageId: "page-1-de-new" },
            changedBySync: true
        });
        expect(remapped.tree[1]).toEqual(before.tree[1]);
    });

    it("maps once for a copy that syncs and re-maps, and not at all for an idle build", async () => {
        delete testPageTranslations["page-1"];
        const ctx = await setup();
        const copy = await createClone(ctx, "draft");
        await build(ctx);
        expect((await latestOf(ctx, copy.menuId)).tree[0].missingTranslation).toBe(true);

        await publishRootChange(ctx);
        testPageTranslations["page-1"] = { de: "page-1-de" };
        buildNodeTypeCalls.mapToLanguage = {};
        await build(ctx);

        expect(buildNodeTypeCalls.mapToLanguage.testPage).toHaveLength(1);
        const latest = await latestOf(ctx, copy.menuId);
        expect(latest.tree).toHaveLength(3);
        expect(latest.tree[0].data).toEqual({ pageId: "page-1-de" });
        expect(latest.tree[0].missingTranslation).toBeUndefined();

        buildNodeTypeCalls.mapToLanguage = {};
        writeFailures.calls = 0;
        await build(ctx);

        expect(buildNodeTypeCalls.mapToLanguage).toEqual({});
        expect(writeFailures.calls).toBe(0);
    });

    it("blocks the sync of a copy with a copy-only node with invalid stored data and names the node", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "draft");
        await build(ctx);
        const current = await latestOf(ctx, copy.menuId);
        const broken: NavigationMenuNode = {
            id: "node-dddddd",
            type: "testStrict",
            title: "Broken",
            data: { url: 5 },
            extensions: {},
            children: []
        };
        const written = await ctx.container
            .resolve(UpdateMenuRepository)
            .execute({ menuId: copy.menuId, tree: [...current.tree, broken] });
        expect(written.isOk()).toBe(true);
        const before = await latestOf(ctx, copy.menuId);
        const record = (await ctx.records.get(copy.menuId)).value!;

        await publishRootChange(ctx);
        await build(ctx);
        await build(ctx);

        const latest = await latestOf(ctx, copy.menuId);
        expect(latest.savedOn).toBe(before.savedOn);
        expect((await stateOf(ctx, copy.menuId)).lastSyncedSourceHash).toBe(
            record.clonedSourceHash
        );
        const owner = (await ctx.owners.get(ctx.groupId)).value!;
        expect(owner.syncErrors[copy.menuId].message).toBe("Node node-dddddd: invalidData");
    });

    it("leaves a publishing copy unpublished when an editor saves between its next stamp and its write, then syncs and publishes it", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "publish");
        await build(ctx);
        const live = (await publishedOf(ctx, copy.menuId))!;
        expect(live).not.toBeNull();
        await publishRootChange(ctx);

        let marker = -1;
        writeFailures.beforeNext = async () => {
            marker = ownerHooks.patches.length;
            const latest = await latestOf(ctx, copy.menuId);
            await saveTree(
                ctx,
                copy.menuId,
                translated(latest.tree, { "node-bbbbbb": "Startseite" })
            );
        };
        let publishedBetween: NavigationMenu | null = null;
        let stateBetween: Awaited<ReturnType<typeof stateOf>> | null = null;
        const responses = await build(ctx, {
            beforeIteration: async () => {
                publishedBetween = await publishedOf(ctx, copy.menuId);
                stateBetween = await stateOf(ctx, copy.menuId);
            }
        });

        expect(responses.map(r => r.status)).toEqual([
            TaskResultStatus.CONTINUE,
            TaskResultStatus.DONE
        ]);
        // The first iteration wrote the next stamp, did not publish and touched only the heartbeat.
        expect(publishedBetween!.id).toBe(live.id);
        expect(stateBetween!.nextStamp).toBeTruthy();
        expect(Object.keys(ownerHooks.patches[marker])).toEqual(["heartbeatAt"]);

        const latest = await latestOf(ctx, copy.menuId);
        expect(latest.tree.map(node => node.sourceNodeId)).toEqual([
            "node-aaaaaa",
            "node-bbbbbb",
            "node-cccccc"
        ]);
        expect(latest.tree[1].title).toBe("Startseite");
        expect((await publishedOf(ctx, copy.menuId))?.id).toBe(latest.id);
        expect((await ctx.owners.get(ctx.groupId)).value!.syncErrors).toEqual({});
    });

    it("records a forced sync that changes nothing as handled and writes no revision", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "manual");
        await build(ctx);
        const before = await latestOf(ctx, copy.menuId);
        writeFailures.calls = 0;

        const triggered = await ctx.trigger.execute({
            groupKeys: [ctx.groupId],
            syncRequestedMenuIds: [copy.menuId]
        });
        expect(triggered.isOk()).toBe(true);
        const requestedAt = (await ctx.requests.get(ctx.groupId)).value!.syncRequestedAt[
            copy.menuId
        ];
        await runLastTask(ctx);

        expect(writeFailures.calls).toBe(0);
        const latest = await latestOf(ctx, copy.menuId);
        expect(latest.id).toBe(before.id);
        expect(latest.savedOn).toBe(before.savedOn);
        const owner = (await ctx.owners.get(ctx.groupId)).value!;
        expect(owner.syncHandledAt[copy.menuId]).toBe(requestedAt);
        expect(owner.syncErrors).toEqual({});
    });

    it("does not create the sync state of a new copy once the owner record is not ours", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "draft");
        latestHooks.beforeNext = async () => {
            await ctx.owners.update(ctx.groupId, { ownerToken: "someone-else" });
        };

        await build(ctx);

        expect(await stateOf(ctx, copy.menuId)).toBeUndefined();
        expect((await ctx.owners.get(ctx.groupId)).value!.ownerToken).toBe("someone-else");
    });

    it("does not record the source hash of a sync that changed nothing once the owner record is not ours", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "draft");
        await build(ctx);
        const before = await latestOf(ctx, copy.menuId);
        await ctx.syncStates.update(copy.menuId, { lastSyncedSourceHash: "stale-hash" });
        writeFailures.calls = 0;
        latestHooks.beforeNext = async () => {
            await ctx.owners.update(ctx.groupId, { ownerToken: "someone-else" });
        };

        await build(ctx);

        expect(writeFailures.calls).toBe(0);
        expect((await latestOf(ctx, copy.menuId)).savedOn).toBe(before.savedOn);
        expect((await stateOf(ctx, copy.menuId)).lastSyncedSourceHash).toBe("stale-hash");
        expect((await ctx.owners.get(ctx.groupId)).value!.ownerToken).toBe("someone-else");
    });

    it("heals a pass stopped after the next stamp: the earlier pending publish survives, the next pass syncs and publishes", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "publishWhenTranslated");
        await build(ctx);
        const stamped = await latestOf(ctx, copy.menuId);
        // The flags are cleared without a build: the adopted revision waits to be published.
        await saveTree(ctx, copy.menuId, withoutFlags(stamped.tree));
        const pending = await latestOf(ctx, copy.menuId);
        expect(pending.systemStamp).toBe(stamped.systemStamp);

        await saveTree(ctx, ctx.root.menuId, movedHomeRootTree);
        await publishLatest(ctx.container, ctx.root.menuId);
        writeFailures.once = true;
        await build(ctx);

        expect(writeFailures.once).toBe(false);
        expect(await publishedOf(ctx, copy.menuId)).toBeNull();
        expect((await latestOf(ctx, copy.menuId)).id).toBe(pending.id);
        const state = await stateOf(ctx, copy.menuId);
        expect(state.pendingStamp).toBe(pending.systemStamp);
        expect(state.nextStamp).toBeTruthy();
        expect(state.nextStamp).not.toBe(pending.systemStamp);
        expect((await ctx.owners.get(ctx.groupId)).value!.syncErrors[copy.menuId].message).toBe(
            "Write failed."
        );

        await build(ctx);

        const latest = await latestOf(ctx, copy.menuId);
        expect(latest.tree[1].data).toEqual({ url: "/start", ref: "home" });
        expect((await publishedOf(ctx, copy.menuId))?.id).toBe(latest.id);
        const healed = await stateOf(ctx, copy.menuId);
        expect(healed.pendingStamp).toBe(latest.systemStamp);
        expect(healed.lastSyncedSourceHash).toBe(await rootSourceHash(ctx));
        expect((await ctx.owners.get(ctx.groupId)).value!.syncErrors).toEqual({});
    });

    it("heals a pass stopped after the revision: the next pass publishes it without a second revision", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "publish");
        await build(ctx);
        await publishRootChange(ctx);
        syncStateFailures.pendingOnce = true;
        writeFailures.calls = 0;
        await build(ctx);

        expect(syncStateFailures.pendingOnce).toBe(false);
        expect(writeFailures.calls).toBe(1);
        const written = await latestOf(ctx, copy.menuId);
        expect(written.tree).toHaveLength(3);
        expect((await publishedOf(ctx, copy.menuId))?.id).not.toBe(written.id);
        expect((await stateOf(ctx, copy.menuId)).nextStamp).toBe(written.systemStamp);

        await build(ctx);

        expect(writeFailures.calls).toBe(1);
        const latest = await latestOf(ctx, copy.menuId);
        expect(latest.id).toBe(written.id);
        expect(latest.savedOn).toBe(written.savedOn);
        expect((await publishedOf(ctx, copy.menuId))?.id).toBe(latest.id);
        expect((await stateOf(ctx, copy.menuId)).lastSyncedSourceHash).toBe(
            await rootSourceHash(ctx)
        );
        expect((await ctx.owners.get(ctx.groupId)).value!.syncErrors).toEqual({});
    });

    it("sets the last system write from the latest revision when its state update was lost", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "publish");
        await build(ctx);
        await publishRootChange(ctx);
        syncStateFailures.pendingOnce = true;
        await build(ctx);

        const written = await latestOf(ctx, copy.menuId);
        expect(written.tree).toHaveLength(3);
        const lostState = await stateOf(ctx, copy.menuId);
        expect(lostState.systemSavedOn).not.toBe(written.savedOn);
        expect(Object.hasOwn(lostState.systemWrites, written.id)).toBe(false);

        await build(ctx);

        expect((await latestOf(ctx, copy.menuId)).id).toBe(written.id);
        const healedState = await stateOf(ctx, copy.menuId);
        expect(healedState.systemSavedOn).toBe(written.savedOn);
        expect(healedState.systemWrites[written.id]).toBe(written.savedOn);
        expect((await publishedOf(ctx, copy.menuId))?.id).toBe(written.id);

        const healed = await stateOf(ctx, copy.menuId);
        await build(ctx);

        expect(await stateOf(ctx, copy.menuId)).toEqual(healed);
    });

    it("heals a pass stopped before the forced sync was recorded: the sync runs again and writes no revision", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "manual");
        await build(ctx);
        await publishRootChange(ctx);
        const triggered = await ctx.trigger.execute({
            groupKeys: [ctx.groupId],
            syncRequestedMenuIds: [copy.menuId]
        });
        expect(triggered.isOk()).toBe(true);
        const requestedAt = (await ctx.requests.get(ctx.groupId)).value!.syncRequestedAt[
            copy.menuId
        ];
        ownerHooks.handledOnce = true;
        writeFailures.calls = 0;
        let handledBetween: boolean | null = null;

        await runLastTask(ctx, {
            beforeIteration: async () => {
                const owner = (await ctx.owners.get(ctx.groupId)).value!;
                handledBetween ??= Object.hasOwn(owner.syncHandledAt, copy.menuId);
            }
        });

        expect(ownerHooks.handledOnce).toBe(false);
        expect(handledBetween).toBe(false);
        expect(writeFailures.calls).toBe(1);
        const latest = await latestOf(ctx, copy.menuId);
        expect(latest.tree).toHaveLength(3);
        const owner = (await ctx.owners.get(ctx.groupId)).value!;
        expect(owner.syncHandledAt[copy.menuId]).toBe(requestedAt);
        expect(owner.syncErrors).toEqual({});
    });
});
