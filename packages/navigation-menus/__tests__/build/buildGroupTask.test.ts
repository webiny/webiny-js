import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { Result } from "@webiny/feature/api";
import { z } from "zod";
import type { Container } from "@webiny/di";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { TaskResultStatus } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { NotifyRecordChangeUseCase } from "@webiny/api-core/features/websockets/index.js";
import { NavigationNodeType } from "~/api/contracts/index.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { TestTemplateSettingsField } from "~tests/helpers/settings.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestListNodeType } from "~tests/helpers/buildNodeTypes.js";
import { buildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { resetBuildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { createCopy } from "~tests/helpers/menus.js";
import { publishLatest } from "~tests/helpers/menus.js";
import { tokenOf } from "~tests/helpers/menus.js";
import { runBuildTask } from "~/testing/index.js";
import { NoopTaskService } from "~/testing/index.js";
import { FakeBuildTaskStatus } from "~/testing/index.js";
import type { RunBuildTaskOptions } from "~/testing/index.js";
import { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { GroupRequestRepository } from "~/api/features/GroupRequests/abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import { SyncStateRepository } from "~/api/features/SyncStates/abstractions.js";
import { WatchRecordRepository } from "~/api/features/WatchRecords/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { UpdateMenuUseCase } from "~/api/features/UpdateMenu/abstractions/index.js";
import { UnpublishMenuUseCase } from "~/api/features/UnpublishMenu/abstractions/index.js";
import { DeleteMenuUseCase } from "~/api/features/DeleteMenu/abstractions/index.js";
import { DetachMenuCopyUseCase } from "~/api/features/DetachMenuCopy/abstractions.js";
import type { BuildGroupTaskInput } from "~/api/features/BuildGroupTask/types.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuBuild } from "~/api/domain/NavigationMenuBuild.js";
import type { NavigationMenuBuildKey } from "~/api/domain/NavigationMenuBuild.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuSyncStatePatch } from "~/api/domain/NavigationMenuSyncState.js";
import type { NavigationMenuGroupOwnerPatch } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSettingsStorageInput } from "~/api/domain/NavigationMenuSettingsRecord.js";

interface TestHooks {
    /** Called by every `testHook` resolve; throwing from it rejects the build. */
    onResolve: (() => Promise<void>) | null;
    /** While set, `testHook` throws in `watchIds`. */
    failWatchIds: boolean;
}

const hooks: TestHooks = { onResolve: null, failWatchIds: false };

class TestHookNodeTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "testHook";
    public readonly label = "Test hook";
    public readonly languageAware = false;
    public readonly expands = false;
    public readonly dataSchema = z.record(z.string(), z.unknown());

    public titleRequired() {
        return false;
    }

    public allowsChildren() {
        return false;
    }

    public watchIds(node: NavigationMenuNode) {
        if (hooks.failWatchIds) {
            throw new Error("Watch ids failed.");
        }
        return [`testHook:${node.id}`];
    }

    public async resolve(nodes: NavigationMenuNode[]) {
        buildNodeTypeCalls.resolve[this.type] = [
            ...(buildNodeTypeCalls.resolve[this.type] ?? []),
            nodes.map(node => node.id)
        ];
        await hooks.onResolve?.();
        return nodes.map(node => ({
            nodeId: node.id,
            live: true,
            url: node.data.url as string | undefined
        }));
    }
}

const TestHookNodeType = NavigationNodeType.createImplementation({
    implementation: TestHookNodeTypeImpl,
    dependencies: []
});

interface StorageFailures {
    /** When set, the next `MenuBuildRepository.listByGroup` call fails and clears it. */
    listByGroup: boolean;
    /** While set, `MenuBuildRepository.listByGroup` returns no builds (a lagging list index). */
    listByGroupLags: boolean;
}

const failures: StorageFailures = { listByGroup: false, listByGroupLags: false };

class FailingMenuBuildRepositoryImpl implements MenuBuildRepository.Interface {
    constructor(private readonly decoratee: MenuBuildRepository.Interface) {}

    get(key: NavigationMenuBuildKey) {
        return this.decoratee.get(key);
    }

    getMany(keys: NavigationMenuBuildKey[]) {
        return this.decoratee.getMany(keys);
    }

    async listByGroup(groupId: string) {
        if (failures.listByGroup) {
            failures.listByGroup = false;
            return Result.fail(NavigationMenuPersistenceError.from(new Error("Storage failed.")));
        }
        if (failures.listByGroupLags) {
            return Result.ok<NavigationMenuBuild[]>([]);
        }
        return this.decoratee.listByGroup(groupId);
    }

    listBySlug(slug: string) {
        return this.decoratee.listBySlug(slug);
    }

    listPage(after: string | undefined, limit: number) {
        return this.decoratee.listPage(after, limit);
    }

    save(build: NavigationMenuBuild) {
        return this.decoratee.save(build);
    }

    deleteMany(keys: NavigationMenuBuildKey[]) {
        return this.decoratee.deleteMany(keys);
    }
}

const FailingMenuBuildRepository = MenuBuildRepository.createDecorator({
    decorator: FailingMenuBuildRepositoryImpl,
    dependencies: []
});

interface ReleaseHooks {
    /** Runs once right after the next owner update that clears the owner token. */
    afterRelease: (() => Promise<void>) | null;
}

const releaseHooks: ReleaseHooks = { afterRelease: null };

class HookedGroupOwnerRepositoryImpl implements GroupOwnerRepository.Interface {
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
        const result = await this.decoratee.update(groupKey, patch, expectedOwnerToken);
        const hook = releaseHooks.afterRelease;
        if (hook && patch.ownerToken === null) {
            releaseHooks.afterRelease = null;
            await hook();
        }
        return result;
    }
}

const HookedGroupOwnerRepository = GroupOwnerRepository.createDecorator({
    decorator: HookedGroupOwnerRepositoryImpl,
    dependencies: []
});

interface ListLag {
    /** Records `MenuSettingsRecordRepository.listByGroup` still lists, with their old group id. */
    stale: NavigationMenuSettingsRecord[];
}

const listLag: ListLag = { stale: [] };

class LaggingMenuSettingsRecords implements MenuSettingsRecordRepository.Interface {
    constructor(private readonly decoratee: MenuSettingsRecordRepository.Interface) {}

    get(menuId: string) {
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

const LaggingMenuSettingsRecordRepository = MenuSettingsRecordRepository.createDecorator({
    decorator: LaggingMenuSettingsRecords,
    dependencies: []
});

interface SyncStateFailures {
    /** Every `updateMany` with menu ids fails without writing. */
    updateMany: boolean;
}

const syncStateFailures: SyncStateFailures = { updateMany: false };

class FailingSyncStates implements SyncStateRepository.Interface {
    constructor(private readonly decoratee: SyncStateRepository.Interface) {}

    getMany(menuIds: string[]) {
        return this.decoratee.getMany(menuIds);
    }

    listByWatchIds(watchIds: string[]) {
        return this.decoratee.listByWatchIds(watchIds);
    }

    update(menuId: string, patch: NavigationMenuSyncStatePatch) {
        return this.decoratee.update(menuId, patch);
    }

    async updateMany(menuIds: string[], patch: NavigationMenuSyncStatePatch) {
        if (syncStateFailures.updateMany && menuIds.length > 0) {
            return Result.fail(NavigationMenuPersistenceError.from(new Error("State failed.")));
        }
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

/** Records every message; throws on the next call when `nextFailure` is set. */
class FakeNotifyRecordChange implements NotifyRecordChangeUseCase.Interface {
    public readonly calls: NotifyRecordChangeUseCase.Params[] = [];
    public nextFailure: Error | null = null;

    async execute(params: NotifyRecordChangeUseCase.Params) {
        this.calls.push(params);
        if (this.nextFailure) {
            const failure = this.nextFailure;
            this.nextFailure = null;
            throw failure;
        }
    }
}

const link = (id: string): NavigationMenuNode => ({
    id,
    type: "testLink",
    title: id,
    data: { url: `/${id}`, ref: id },
    extensions: {},
    children: []
});

const hookNode = (id: string): NavigationMenuNode => ({
    id,
    type: "testHook",
    title: id,
    data: { url: `/${id}` },
    extensions: {},
    children: []
});

const listNode = (id: string, watchId: string): NavigationMenuNode => ({
    id,
    type: "testList",
    title: id,
    data: { items: [{ key: id, title: id, url: `/${id}`, watchIds: [watchId] }] },
    extensions: {},
    children: []
});

const setup = async () => {
    const notify = new FakeNotifyRecordChange();
    const { container } = await useHandler({
        register: c => {
            c.registerInstance(NotifyRecordChangeUseCase, notify);
            c.register(TestTemplateSettingsField);
            c.register(TestLinkNodeType);
            c.register(TestHookNodeType);
            c.register(TestListNodeType);
            c.registerDecorator(FailingMenuBuildRepository);
            c.registerDecorator(HookedGroupOwnerRepository);
            c.registerDecorator(LaggingMenuSettingsRecordRepository);
            c.registerDecorator(FailingSyncStatesDecorator);
        }
    }).handle();
    return {
        container,
        trigger: container.resolve(TriggerGroupBuild),
        requests: container.resolve(GroupRequestRepository),
        owners: container.resolve(GroupOwnerRepository),
        builds: container.resolve(MenuBuildRepository),
        syncStates: container.resolve(SyncStateRepository),
        watchRecords: container.resolve(WatchRecordRepository),
        groups: container.resolve(MenuGroupRepository),
        settingsRecords: container.resolve(MenuSettingsRecordRepository),
        tasks: container.resolve(TaskService) as unknown as NoopTaskService,
        status: container.resolve(BuildTaskStatus) as unknown as FakeBuildTaskStatus,
        notify
    };
};

type Context = Awaited<ReturnType<typeof setup>>;

const createRoot = async (
    container: Container,
    tree: NavigationMenuNode[],
    slug = "main"
): Promise<NavigationMenu> => {
    const created = await container
        .resolve(CreateMenuUseCase)
        .execute({ title: "Main", slug, tree });
    expect(created.isOk()).toBe(true);
    return created.value!.menu;
};

/** A published root with a `link-root` node and a published `de` copy with a `link-de` node. */
const createGroup = async (ctx: Context) => {
    const root = await createRoot(ctx.container, [link("link-root")]);
    await publishLatest(ctx.container, root.menuId);
    const copy = await createCopy(ctx.container, root.menuId, "de", [link("link-de")]);
    await publishLatest(ctx.container, copy.menuId);
    return { root, copy, groupId: root.menuId };
};

/** Saves the tree as a draft of the menu. */
const saveDraft = async (ctx: Context, menuId: string, tree: NavigationMenuNode[]) => {
    const token = await tokenOf(ctx.container, menuId);
    const updated = await ctx.container.resolve(UpdateMenuUseCase).execute({ menuId, token, tree });
    expect(updated.isOk()).toBe(true);
};

const startBuild = async (
    ctx: Context,
    input: TriggerGroupBuild.Input
): Promise<BuildGroupTaskInput> => {
    const triggered = await ctx.trigger.execute(input);
    expect(triggered.isOk()).toBe(true);
    return ctx.tasks.triggered[ctx.tasks.triggered.length - 1].input as BuildGroupTaskInput;
};

const build = async (
    ctx: Context,
    input: TriggerGroupBuild.Input,
    options: Omit<RunBuildTaskOptions, "input"> = {}
) => {
    return runBuildTask(ctx.container, { input: await startBuild(ctx, input), ...options });
};

const ownerOf = async (ctx: Context, groupKey: string) => (await ctx.owners.get(groupKey)).value!;

/** Keys of the groups that watch the id. */
const groupsOf = async (ctx: Context, watchId: string) =>
    (await ctx.watchRecords.listGroupKeys([watchId])).value!;

const requestIdOf = async (ctx: Context, groupKey: string) =>
    (await ctx.requests.get(groupKey)).value!.requestId;

const resolvedTestLinks = (): string[] => (buildNodeTypeCalls.resolve.testLink ?? []).flat();

/** Close to timeout on the first check only. */
const closeOnFirstCheck = () => {
    let checks = 0;
    return () => {
        checks++;
        return checks === 1;
    };
};

describe("BuildGroupTask", () => {
    beforeEach(() => {
        hooks.onResolve = null;
        hooks.failWatchIds = false;
        failures.listByGroup = false;
        failures.listByGroupLags = false;
        releaseHooks.afterRelease = null;
        listLag.stale = [];
        syncStateFailures.updateMany = false;
        resetBuildNodeTypeCalls();
    });

    it("builds the published root and copy with the group slug and their languages", async () => {
        const ctx = await setup();
        const { root, copy, groupId } = await createGroup(ctx);

        const responses = await build(ctx, { groupKeys: [groupId] });
        expect(responses.map(r => r.status)).toEqual([TaskResultStatus.DONE]);

        const builds = (await ctx.builds.listByGroup(groupId)).value!;
        expect(builds.map(b => [b.menuId, b.slug, b.language ?? null]).sort()).toEqual(
            [
                [root.menuId, "main", null],
                [copy.menuId, "main", "de"]
            ].sort()
        );
        const rootBuild = (await ctx.builds.get({ slug: "main" })).value!;
        expect(rootBuild.resolvedTree.map(n => n.id)).toEqual(["link-root"]);

        const owner = await ownerOf(ctx, groupId);
        expect(owner.everBuilt).toBe(true);
        expect(owner.slugConflict).toBe(false);
        expect(owner.ownerToken).toBeUndefined();
        expect(owner.buildTaskId).toBeUndefined();
        expect(owner.handledRequestId).toBe(await requestIdOf(ctx, groupId));
        expect(owner.buildErrors).toEqual({});
    });

    it("skips a draft-only menu", async () => {
        const ctx = await setup();
        const root = await createRoot(ctx.container, [link("link-root")]);
        await publishLatest(ctx.container, root.menuId);
        const draft = await createCopy(ctx.container, root.menuId, "de", [link("link-de")]);

        await build(ctx, { groupKeys: [root.menuId] });

        const builds = (await ctx.builds.listByGroup(root.menuId)).value!;
        expect(builds.map(b => b.menuId)).toEqual([root.menuId]);
        expect((await ctx.syncStates.getMany([draft.menuId])).value).toEqual([]);
    });

    it("deletes the build of an unpublished menu and keeps its sync state with no watch ids", async () => {
        const ctx = await setup();
        const { copy, groupId } = await createGroup(ctx);
        await build(ctx, { groupKeys: [groupId] });
        const before = (await ctx.syncStates.getMany([copy.menuId])).value!;
        expect(before[0].systemWatchIds).toEqual(["testLink:link-de"]);

        const unpublished = await ctx.container.resolve(UnpublishMenuUseCase).execute({
            menuId: copy.menuId,
            token: await tokenOf(ctx.container, copy.menuId)
        });
        expect(unpublished.isOk()).toBe(true);
        await build(ctx, { groupKeys: [groupId] });

        expect((await ctx.builds.get({ slug: "main", language: "de" })).value).toBeNull();
        expect((await ctx.builds.get({ slug: "main" })).value).not.toBeNull();
        const after = (await ctx.syncStates.getMany([copy.menuId])).value!;
        expect(after).toEqual([{ menuId: copy.menuId, systemWatchIds: [], systemWrites: {} }]);
    });

    it("continues without clearing the watch ids of an unpublished menu when the sync state write fails", async () => {
        const ctx = await setup();
        const { copy, groupId } = await createGroup(ctx);
        await build(ctx, { groupKeys: [groupId] });

        const unpublished = await ctx.container.resolve(UnpublishMenuUseCase).execute({
            menuId: copy.menuId,
            token: await tokenOf(ctx.container, copy.menuId)
        });
        expect(unpublished.isOk()).toBe(true);
        const input = await startBuild(ctx, { groupKeys: [groupId] });

        syncStateFailures.updateMany = true;
        const responses = await runBuildTask(ctx.container, { input });

        const first = responses[0];
        if (first.status !== TaskResultStatus.CONTINUE) {
            throw new Error("Expected a continue response.");
        }
        expect(first.input).toEqual({
            groupKey: groupId,
            ownerToken: input.ownerToken,
            requestId: await requestIdOf(ctx, groupId),
            doneMenuIds: [groupId],
            released: false
        });
        const after = (await ctx.syncStates.getMany([copy.menuId])).value!;
        expect(after[0].systemWatchIds).toEqual(["testLink:link-de"]);
    });

    it("deletes the build of an unpublished menu when the group's build list lags", async () => {
        const ctx = await setup();
        const { copy, groupId } = await createGroup(ctx);
        await build(ctx, { groupKeys: [groupId] });
        expect((await ctx.builds.get({ slug: "main", language: "de" })).value).not.toBeNull();

        const unpublished = await ctx.container.resolve(UnpublishMenuUseCase).execute({
            menuId: copy.menuId,
            token: await tokenOf(ctx.container, copy.menuId)
        });
        expect(unpublished.isOk()).toBe(true);
        failures.listByGroupLags = true;
        await build(ctx, { groupKeys: [groupId] });

        expect((await ctx.builds.get({ slug: "main", language: "de" })).value).toBeNull();
        expect((await ctx.builds.get({ slug: "main" })).value).not.toBeNull();
        const after = (await ctx.syncStates.getMany([copy.menuId])).value!;
        expect(after).toEqual([{ menuId: copy.menuId, systemWatchIds: [], systemWrites: {} }]);
    });

    it("stores the published tree's watch ids even after a newer draft removed the node", async () => {
        const ctx = await setup();
        const root = await createRoot(ctx.container, [link("link-aaaa"), link("link-bbbb")]);
        await publishLatest(ctx.container, root.menuId);
        const updated = await ctx.container.resolve(UpdateMenuUseCase).execute({
            menuId: root.menuId,
            token: await tokenOf(ctx.container, root.menuId),
            tree: [link("link-bbbb")]
        });
        expect(updated.isOk()).toBe(true);

        await build(ctx, { groupKeys: [root.menuId] });

        const states = (await ctx.syncStates.getMany([root.menuId])).value!;
        expect(states[0].systemWatchIds.sort()).toEqual([
            "testLink:link-aaaa",
            "testLink:link-bbbb"
        ]);
    });

    it("keeps the previous build of a menu whose node type throws and records the error", async () => {
        const ctx = await setup();
        const root = await createRoot(ctx.container, [hookNode("hook-root")]);
        await publishLatest(ctx.container, root.menuId);
        const copy = await createCopy(ctx.container, root.menuId, "de", [link("link-de")]);
        await publishLatest(ctx.container, copy.menuId);
        const groupId = root.menuId;

        await build(ctx, { groupKeys: [groupId] });
        const previous = (await ctx.builds.get({ slug: "main" })).value!;

        hooks.onResolve = async () => {
            throw new Error("Node type failed.");
        };
        resetBuildNodeTypeCalls();
        const responses = await build(ctx, { groupKeys: [groupId] });
        expect(responses.map(r => r.status)).toEqual([TaskResultStatus.DONE]);

        expect((await ctx.builds.get({ slug: "main" })).value).toEqual(previous);
        expect(resolvedTestLinks()).toEqual(["link-de"]);
        const failed = await ownerOf(ctx, groupId);
        expect(failed.buildErrors[root.menuId]).toMatchObject({ message: "Node type failed." });
        expect(failed.buildErrors[root.menuId].at).toBeTruthy();
        expect(failed.buildErrors[copy.menuId]).toBeUndefined();

        hooks.onResolve = null;
        await build(ctx, { groupKeys: [groupId] });
        expect((await ownerOf(ctx, groupId)).buildErrors).toEqual({});
        expect((await ctx.builds.get({ slug: "main" })).value!.builtAt).not.toBe(previous.builtAt);
    });

    it("watches published, copy and generated targets, not a root's draft", async () => {
        const ctx = await setup();
        const root = await createRoot(ctx.container, [
            link("link-root"),
            listNode("list-root", "generated:root")
        ]);
        const groupId = root.menuId;
        await publishLatest(ctx.container, root.menuId);
        await saveDraft(ctx, root.menuId, [link("link-root-draft")]);
        const copy = await createCopy(ctx.container, root.menuId, "de", [
            link("link-de"),
            listNode("list-de", "generated:de")
        ]);
        await publishLatest(ctx.container, copy.menuId);
        await saveDraft(ctx, copy.menuId, [link("link-de-draft")]);
        const marked = await ctx.settingsRecords.update(copy.menuId, {
            source: root.menuId,
            syncMode: "manual"
        });
        expect(marked.isOk()).toBe(true);

        // The first check follows the copy's sync, the second one the first built menu.
        let checks = 0;
        const responses = await build(
            ctx,
            { groupKeys: [groupId] },
            {
                isCloseToTimeout: () => {
                    checks++;
                    return checks === 2;
                },
                beforeIteration: async () => {
                    expect((await ctx.builds.listByGroup(groupId)).value).toHaveLength(1);
                }
            }
        );

        expect(responses).toHaveLength(2);
        const watched = (await ctx.watchRecords.getWatchedIds(groupId)).value!;
        expect(watched.sort()).toEqual([
            "generated:de",
            "generated:root",
            "testLink:link-de",
            "testLink:link-de-draft",
            "testLink:link-root"
        ]);
        const naming = (await ctx.watchRecords.listNaming(groupId, watched)).value!;
        expect(naming.sort()).toEqual(watched);
        expect(await groupsOf(ctx, "testLink:link-root-draft")).toEqual([]);
    });

    it("stops watching a target only after a good build without it", async () => {
        const ctx = await setup();
        const root = await createRoot(ctx.container, [link("link-root")]);
        await publishLatest(ctx.container, root.menuId);
        await build(ctx, { groupKeys: [root.menuId] });
        await saveDraft(ctx, root.menuId, [hookNode("hook-root")]);
        await publishLatest(ctx.container, root.menuId);

        hooks.onResolve = async () => {
            throw new Error("Node type failed.");
        };
        await build(ctx, { groupKeys: [root.menuId] });
        expect(await groupsOf(ctx, "testLink:link-root")).toEqual([root.menuId]);

        hooks.onResolve = null;
        await build(ctx, { groupKeys: [root.menuId] });
        expect(await groupsOf(ctx, "testLink:link-root")).toEqual([]);
        expect(await groupsOf(ctx, "testHook:hook-root")).toEqual([root.menuId]);
    });

    it("a node type whose watchIds throws fails only its menu and removes nothing", async () => {
        const ctx = await setup();
        const root = await createRoot(ctx.container, [link("link-root")]);
        const groupId = root.menuId;
        await publishLatest(ctx.container, root.menuId);
        const copy = await createCopy(ctx.container, root.menuId, "de", [hookNode("hook-de")]);
        const marked = await ctx.settingsRecords.update(copy.menuId, {
            source: root.menuId,
            syncMode: "manual"
        });
        expect(marked.isOk()).toBe(true);
        await build(ctx, { groupKeys: [groupId] });
        await saveDraft(ctx, root.menuId, [link("link-new")]);
        await publishLatest(ctx.container, root.menuId);

        // Only the unpublished draft of the copy throws, so no menu gets a build error.
        hooks.failWatchIds = true;
        const responses = await build(ctx, { groupKeys: [groupId] });

        expect(responses.map(r => r.status)).toEqual([TaskResultStatus.DONE]);
        expect((await ownerOf(ctx, groupId)).buildErrors).toEqual({});
        const watched = (await ctx.watchRecords.getWatchedIds(groupId)).value!;
        expect(watched.sort()).toEqual([
            "testHook:hook-de",
            "testLink:link-new",
            "testLink:link-root"
        ]);
        const naming = (await ctx.watchRecords.listNaming(groupId, watched)).value!;
        expect(naming.sort()).toEqual(watched);

        // The copy is published without the node, which stays in its newer draft.
        hooks.failWatchIds = false;
        await saveDraft(ctx, copy.menuId, [link("link-de")]);
        await publishLatest(ctx.container, copy.menuId);
        await saveDraft(ctx, copy.menuId, [hookNode("hook-de")]);
        hooks.failWatchIds = true;
        await build(ctx, { groupKeys: [groupId] });

        const owner = await ownerOf(ctx, groupId);
        expect(Object.keys(owner.buildErrors)).toEqual([copy.menuId]);
        expect(owner.buildErrors[copy.menuId].message).toBe("Watch ids failed.");
        const copyBuild = (await ctx.builds.get({ slug: "main", language: "de" })).value!;
        expect(copyBuild.resolvedTree.map(n => n.id)).toEqual(["link-de"]);
    });

    it("removes the sync state and build of a deleted menu and records the deletion", async () => {
        const ctx = await setup();
        const { copy, groupId } = await createGroup(ctx);
        await build(ctx, { groupKeys: [groupId] });
        expect((await ctx.syncStates.getMany([copy.menuId])).value).toHaveLength(1);

        const deleted = await ctx.container.resolve(DeleteMenuUseCase).execute(copy.menuId);
        expect(deleted.isOk()).toBe(true);
        const deletedAt = new Date().toISOString();
        await build(ctx, { groupKeys: [groupId], deletedMenuIds: { [copy.menuId]: deletedAt } });

        expect((await ctx.builds.get({ slug: "main", language: "de" })).value).toBeNull();
        expect((await ctx.builds.get({ slug: "main" })).value).not.toBeNull();
        expect((await ctx.syncStates.getMany([copy.menuId])).value).toEqual([]);
        const owner = await ownerOf(ctx, groupId);
        expect(Object.keys(owner.deletionsHandledAt)).toEqual([copy.menuId]);
    });

    it("clears the error entries of a deleted copy and keeps those of a member", async () => {
        const ctx = await setup();
        const { root, copy, groupId } = await createGroup(ctx);
        await build(ctx, { groupKeys: [groupId] });
        const error = { message: "Failed.", at: new Date().toISOString() };
        const seeded = await ctx.owners.update(groupId, {
            buildErrors: { [copy.menuId]: error, [root.menuId]: error },
            syncErrors: { [copy.menuId]: error, [root.menuId]: error }
        });
        expect(seeded.isOk()).toBe(true);

        const deleted = await ctx.container.resolve(DeleteMenuUseCase).execute(copy.menuId);
        expect(deleted.isOk()).toBe(true);
        await build(ctx, {
            groupKeys: [groupId],
            deletedMenuIds: { [copy.menuId]: new Date().toISOString() }
        });

        const owner = await ownerOf(ctx, groupId);
        expect(owner.buildErrors).toEqual({});
        expect(Object.keys(owner.syncErrors)).toEqual([root.menuId]);
    });

    it("clears the error entries of a copy detached from the group", async () => {
        const ctx = await setup();
        const { root, copy, groupId } = await createGroup(ctx);
        await build(ctx, { groupKeys: [groupId] });
        const error = { message: "Failed.", at: new Date().toISOString() };
        const seeded = await ctx.owners.update(groupId, {
            buildErrors: { [copy.menuId]: error },
            syncErrors: { [copy.menuId]: error }
        });
        expect(seeded.isOk()).toBe(true);

        const marked = await ctx.settingsRecords.update(copy.menuId, { source: root.menuId });
        expect(marked.isOk()).toBe(true);
        const detached = await ctx.container
            .resolve(DetachMenuCopyUseCase)
            .execute({ menuId: copy.menuId, slug: "haupt" });
        expect(detached.isOk()).toBe(true);
        await build(ctx, { groupKeys: [groupId] });

        const owner = await ownerOf(ctx, groupId);
        expect(owner.buildErrors).toEqual({});
        expect(owner.syncErrors).toEqual({});
        expect((await ctx.builds.get({ slug: "main" })).value?.menuId).toBe(root.menuId);
    });

    it("removes every build and sync state of a group whose root was deleted", async () => {
        const ctx = await setup();
        const root = await createRoot(ctx.container, [link("link-root")]);
        await publishLatest(ctx.container, root.menuId);
        await build(ctx, { groupKeys: [root.menuId] });
        expect((await ctx.builds.listByGroup(root.menuId)).value).toHaveLength(1);
        expect(await groupsOf(ctx, "testLink:link-root")).toEqual([root.menuId]);

        const deleted = await ctx.container.resolve(DeleteMenuUseCase).execute(root.menuId);
        expect(deleted.isOk()).toBe(true);
        resetBuildNodeTypeCalls();
        const responses = await build(ctx, {
            groupKeys: [root.menuId],
            deletedMenuIds: { [root.menuId]: new Date().toISOString() }
        });
        expect(responses.map(r => r.status)).toEqual([TaskResultStatus.DONE]);

        expect((await ctx.builds.listByGroup(root.menuId)).value).toEqual([]);
        expect((await ctx.builds.get({ slug: "main" })).value).toBeNull();
        expect((await ctx.syncStates.getMany([root.menuId])).value).toEqual([]);
        expect(resolvedTestLinks()).toEqual([]);
        expect(await groupsOf(ctx, "testLink:link-root")).toEqual([]);
        expect((await ctx.watchRecords.getWatchedIds(root.menuId)).value).toEqual([]);
        const owner = await ownerOf(ctx, root.menuId);
        expect(Object.keys(owner.deletionsHandledAt)).toEqual([root.menuId]);
        expect(owner.ownerToken).toBeUndefined();
    });

    it("writes no build when another group's build holds the key", async () => {
        const ctx = await setup();
        const foreign = {
            menuId: "menu-foreign",
            groupId: "group-foreign",
            slug: "main",
            fingerprint: { nodeTypes: {}, nodeFields: "", settings: "", contributions: {} },
            resolvedTree: [],
            nodeIssues: {},
            generatedWatchIds: [],
            builtAt: "2026-01-01T00:00:00.000Z"
        };
        // Created first: the create refuses a slug that a build already holds.
        const root = await createRoot(ctx.container, [link("link-root")]);
        await publishLatest(ctx.container, root.menuId);
        expect((await ctx.builds.save(foreign)).isOk()).toBe(true);

        await build(ctx, { groupKeys: [root.menuId] });

        const owner = await ownerOf(ctx, root.menuId);
        expect(owner.slugConflict).toBe(true);
        expect(owner.everBuilt).toBe(false);
        expect((await ctx.builds.listByGroup(root.menuId)).value).toEqual([]);
        expect((await ctx.builds.get({ slug: "main" })).value!.groupId).toBe("group-foreign");
        expect((await ctx.syncStates.getMany([root.menuId])).value).toEqual([]);
    });

    it("builds one menu per language and records an error on the other", async () => {
        const ctx = await setup();
        const { root, copy, groupId } = await createGroup(ctx);
        const rival = await createCopy(ctx.container, root.menuId, "de", [link("link-rival")]);
        const updated = await ctx.settingsRecords.update(rival.menuId, { source: root.menuId });
        expect(updated.isOk()).toBe(true);
        await publishLatest(ctx.container, rival.menuId);

        const responses = await build(ctx, { groupKeys: [groupId] });
        expect(responses.map(r => r.status)).toEqual([TaskResultStatus.DONE]);

        const builds = (await ctx.builds.listByGroup(groupId)).value!;
        const german = builds.filter(b => b.language === "de");
        expect(german.map(b => b.menuId)).toEqual([copy.menuId]);
        expect(german[0].resolvedTree.map(n => n.id)).toEqual(["link-de"]);

        const owner = await ownerOf(ctx, groupId);
        expect(owner.buildErrors[rival.menuId]).toMatchObject({
            message: "Another menu of this group has the same language."
        });
        expect(owner.buildErrors[rival.menuId].at).toBeTruthy();
        expect(owner.buildErrors[copy.menuId]).toBeUndefined();
        expect(owner.buildErrors[root.menuId]).toBeUndefined();

        await saveDraft(ctx, copy.menuId, [link("link-new")]);
        await publishLatest(ctx.container, copy.menuId);
        await build(ctx, { groupKeys: [groupId] });
        expect(Object.keys((await ownerOf(ctx, groupId)).buildErrors)).toEqual([rival.menuId]);
        expect(await groupsOf(ctx, "testLink:link-new")).toEqual([groupId]);
        expect(await groupsOf(ctx, "testLink:link-de")).toEqual([]);
    });

    it("writes nothing with a wrong owner token", async () => {
        const ctx = await setup();
        const root = await createRoot(ctx.container, [link("link-root")]);
        await publishLatest(ctx.container, root.menuId);
        const input = await startBuild(ctx, { groupKeys: [root.menuId] });
        const before = await ownerOf(ctx, root.menuId);

        const responses = await runBuildTask(ctx.container, {
            input: { ...input, ownerToken: "wrong-token" }
        });

        expect(responses.map(r => r.status)).toEqual([TaskResultStatus.DONE]);
        expect(await ownerOf(ctx, root.menuId)).toEqual(before);
        expect((await ctx.builds.listByGroup(root.menuId)).value).toEqual([]);
        expect((await ctx.syncStates.getMany([root.menuId])).value).toEqual([]);
        expect(resolvedTestLinks()).toEqual([]);
    });

    it("continues with its progress when close to timeout and builds only the rest", async () => {
        const ctx = await setup();
        const { groupId } = await createGroup(ctx);

        const responses = await build(
            ctx,
            { groupKeys: [groupId] },
            {
                isCloseToTimeout: closeOnFirstCheck(),
                beforeIteration: async () => {
                    expect(resolvedTestLinks()).toHaveLength(1);
                    resetBuildNodeTypeCalls();
                }
            }
        );

        expect(responses.map(r => r.status)).toEqual([
            TaskResultStatus.CONTINUE,
            TaskResultStatus.DONE
        ]);
        const first = responses[0];
        if (first.status !== TaskResultStatus.CONTINUE) {
            throw new Error("Expected a continue response.");
        }
        expect(first.input.requestId).toBe(await requestIdOf(ctx, groupId));
        expect(first.input.doneMenuIds).toHaveLength(1);
        expect(resolvedTestLinks()).toHaveLength(1);
        expect((await ctx.builds.listByGroup(groupId)).value).toHaveLength(2);
    });

    it("builds every menu again when the request changed between iterations", async () => {
        const ctx = await setup();
        const { groupId } = await createGroup(ctx);
        ctx.status.active.set("task-1", true);

        const responses = await build(
            ctx,
            { groupKeys: [groupId] },
            {
                isCloseToTimeout: closeOnFirstCheck(),
                beforeIteration: async () => {
                    resetBuildNodeTypeCalls();
                    expect((await ctx.trigger.execute({ groupKeys: [groupId] })).isOk()).toBe(true);
                }
            }
        );

        expect(responses.map(r => r.status)).toEqual([
            TaskResultStatus.CONTINUE,
            TaskResultStatus.DONE
        ]);
        expect(resolvedTestLinks().sort()).toEqual(["link-de", "link-root"]);
        expect(ctx.tasks.triggered).toHaveLength(1);
        const owner = await ownerOf(ctx, groupId);
        expect(owner.handledRequestId).toBe(await requestIdOf(ctx, groupId));
        expect(owner.ownerToken).toBeUndefined();
    });

    it("a target that changes during the build gets a second pass", async () => {
        const ctx = await setup();
        const root = await createRoot(ctx.container, [hookNode("hook-root")]);
        await publishLatest(ctx.container, root.menuId);
        ctx.status.active.set("task-1", true);
        let changed = false;
        hooks.onResolve = async () => {
            if (changed) {
                return;
            }
            changed = true;
            const groupKeys = await groupsOf(ctx, "testHook:hook-root");
            expect((await ctx.trigger.execute({ groupKeys })).isOk()).toBe(true);
        };

        const input = await startBuild(ctx, { groupKeys: [root.menuId] });
        const firstRequestId = await requestIdOf(ctx, root.menuId);
        const responses = await runBuildTask(ctx.container, { input });

        expect(responses.map(r => r.status)).toEqual([TaskResultStatus.DONE]);
        expect(buildNodeTypeCalls.resolve.testHook).toEqual([["hook-root"], ["hook-root"]]);
        expect(ctx.tasks.triggered).toHaveLength(1);
        const owner = await ownerOf(ctx, root.menuId);
        const lastRequestId = await requestIdOf(ctx, root.menuId);
        expect(lastRequestId).not.toBe(firstRequestId);
        expect(owner.handledRequestId).toBe(lastRequestId);
        expect(owner.ownerToken).toBeUndefined();
        expect(owner.buildTaskId).toBeUndefined();
    });

    it("deletes the old-slug builds after a slug change during the first build", async () => {
        const ctx = await setup();
        const { groupId } = await createGroup(ctx);
        ctx.status.active.set("task-1", true);

        await build(
            ctx,
            { groupKeys: [groupId] },
            {
                isCloseToTimeout: closeOnFirstCheck(),
                beforeIteration: async () => {
                    expect((await ctx.builds.listByGroup(groupId)).value).toHaveLength(1);
                    expect((await ctx.groups.updateSlug(groupId, "other")).isOk()).toBe(true);
                    expect((await ctx.trigger.execute({ groupKeys: [groupId] })).isOk()).toBe(true);
                }
            }
        );

        const builds = (await ctx.builds.listByGroup(groupId)).value!;
        expect(builds.map(b => [b.slug, b.language ?? null]).sort()).toEqual(
            [
                ["other", null],
                ["other", "de"]
            ].sort()
        );
        expect((await ctx.builds.get({ slug: "main" })).value).toBeNull();
        expect((await ctx.builds.get({ slug: "main", language: "de" })).value).toBeNull();
    });

    it("does not build a touched menu of another group", async () => {
        const ctx = await setup();
        const root = await createRoot(ctx.container, [link("link-root")]);
        await publishLatest(ctx.container, root.menuId);
        const other = await createRoot(ctx.container, [link("link-other")], "other");
        await publishLatest(ctx.container, other.menuId);

        await build(ctx, { groupKeys: [root.menuId], touchedMenuIds: [other.menuId] });

        const builds = (await ctx.builds.listByGroup(root.menuId)).value!;
        expect(builds.map(b => b.menuId)).toEqual([root.menuId]);
        expect((await ctx.builds.get({ slug: "other" })).value).toBeNull();
        expect(resolvedTestLinks()).toEqual(["link-root"]);
    });

    it("does not build a detached copy its old group's list still shows", async () => {
        const ctx = await setup();
        const { root, copy, groupId } = await createGroup(ctx);
        const detached = await ctx.settingsRecords.update(copy.menuId, {
            groupId: copy.menuId,
            source: null
        });
        expect(detached.isOk()).toBe(true);
        listLag.stale = [{ ...detached.value!, groupId }];

        await build(ctx, { groupKeys: [groupId] });

        const builds = (await ctx.builds.listByGroup(groupId)).value!;
        expect(builds.map(b => b.menuId)).toEqual([root.menuId]);
        expect((await ctx.builds.get({ slug: "main", language: "de" })).value).toBeNull();
        expect(resolvedTestLinks()).toEqual(["link-root"]);
    });

    it("continues after a storage failure and builds in the next iteration", async () => {
        const ctx = await setup();
        const { groupId } = await createGroup(ctx);
        const input = await startBuild(ctx, { groupKeys: [groupId] });

        failures.listByGroup = true;
        const responses = await runBuildTask(ctx.container, { input });

        expect(responses.map(r => r.status)).toEqual([
            TaskResultStatus.CONTINUE,
            TaskResultStatus.DONE
        ]);
        const first = responses[0];
        if (first.status !== TaskResultStatus.CONTINUE) {
            throw new Error("Expected a continue response.");
        }
        expect(first.input).toEqual({
            groupKey: groupId,
            ownerToken: input.ownerToken,
            requestId: await requestIdOf(ctx, groupId),
            doneMenuIds: [],
            released: false
        });
        expect((await ctx.builds.listByGroup(groupId)).value).toHaveLength(2);
        const owner = await ownerOf(ctx, groupId);
        expect(owner.ownerToken).toBeUndefined();
        expect(owner.handledRequestId).toBe(await requestIdOf(ctx, groupId));
    });

    it("removes deleted menus while a slug conflict lasts", async () => {
        const ctx = await setup();
        const { copy, groupId } = await createGroup(ctx);
        await build(ctx, { groupKeys: [groupId] });

        const foreign: NavigationMenuBuild = {
            menuId: "menu-foreign",
            groupId: "group-foreign",
            slug: "main",
            fingerprint: { nodeTypes: {}, nodeFields: "", settings: "", contributions: {} },
            resolvedTree: [],
            nodeIssues: {},
            generatedWatchIds: [],
            builtAt: "2026-01-01T00:00:00.000Z"
        };
        expect((await ctx.builds.save(foreign)).isOk()).toBe(true);
        const deleted = await ctx.container.resolve(DeleteMenuUseCase).execute(copy.menuId);
        expect(deleted.isOk()).toBe(true);

        await build(ctx, {
            groupKeys: [groupId],
            deletedMenuIds: { [copy.menuId]: new Date().toISOString() }
        });

        const owner = await ownerOf(ctx, groupId);
        expect(owner.slugConflict).toBe(true);
        expect(Object.keys(owner.deletionsHandledAt)).toEqual([copy.menuId]);
        expect((await ctx.builds.get({ slug: "main", language: "de" })).value).toBeNull();
        expect((await ctx.syncStates.getMany([copy.menuId])).value).toEqual([]);
        expect((await ctx.builds.get({ slug: "main" })).value!.groupId).toBe("group-foreign");
        expect(await groupsOf(ctx, "testLink:link-root")).toEqual([groupId]);
        expect(await groupsOf(ctx, "testLink:link-de")).toEqual([groupId]);
    });

    it("repeats only the post-release check when the retrigger fails after the release", async () => {
        const ctx = await setup();
        const root = await createRoot(ctx.container, [link("link-root")]);
        await publishLatest(ctx.container, root.menuId);
        const input = await startBuild(ctx, { groupKeys: [root.menuId] });
        const triggeredBefore = ctx.tasks.triggered.length;

        releaseHooks.afterRelease = async () => {
            const changed = await ctx.requests.update(root.menuId, {
                requestId: "request-at-release"
            });
            expect(changed.isOk()).toBe(true);
            ctx.tasks.nextFailure = new Error("Task service failed.");
        };
        const responses = await runBuildTask(ctx.container, {
            input,
            beforeIteration: async () => {
                resetBuildNodeTypeCalls();
            }
        });

        expect(responses.map(r => r.status)).toEqual([
            TaskResultStatus.CONTINUE,
            TaskResultStatus.DONE
        ]);
        const first = responses[0];
        if (first.status !== TaskResultStatus.CONTINUE) {
            throw new Error("Expected a continue response.");
        }
        expect(first.input.released).toBe(true);
        // The second iteration only re-ran the post-release check: no menu was built again.
        expect(resolvedTestLinks()).toEqual([]);
        expect(ctx.tasks.triggered).toHaveLength(triggeredBefore + 1);
        const retriggered = ctx.tasks.triggered[ctx.tasks.triggered.length - 1];
        const owner = await ownerOf(ctx, root.menuId);
        expect(retriggered.input).toEqual({ groupKey: root.menuId, ownerToken: owner.ownerToken });
        expect(owner.ownerToken).toBeTruthy();
    });

    describe("build message", () => {
        const message = (groupId: string) => ({
            type: "navigationMenus.build",
            id: groupId,
            change: "updated",
            identityId: "id-12345678"
        });

        it("is sent once, after the release, when a run ends", async () => {
            const ctx = await setup();
            const { groupId } = await createGroup(ctx);
            let releasedBeforeSend = false;
            ctx.notify.execute = async params => {
                releasedBeforeSend = !(await ownerOf(ctx, groupId)).ownerToken;
                ctx.notify.calls.push(params);
            };

            const responses = await build(ctx, { groupKeys: [groupId] });

            expect(responses.map(r => r.status)).toEqual([TaskResultStatus.DONE]);
            expect(ctx.notify.calls).toEqual([message(groupId)]);
            expect(releasedBeforeSend).toBe(true);
        });

        it("is sent once when the run continues over iterations", async () => {
            const ctx = await setup();
            const { groupId } = await createGroup(ctx);

            const responses = await build(
                ctx,
                { groupKeys: [groupId] },
                {
                    isCloseToTimeout: closeOnFirstCheck(),
                    beforeIteration: async () => {
                        expect(ctx.notify.calls).toEqual([]);
                    }
                }
            );

            expect(responses).toHaveLength(2);
            expect(ctx.notify.calls).toEqual([message(groupId)]);
        });

        it("is sent when the run stops because another task owns the group", async () => {
            const ctx = await setup();
            const root = await createRoot(ctx.container, [link("link-root")]);
            await publishLatest(ctx.container, root.menuId);
            const input = await startBuild(ctx, { groupKeys: [root.menuId] });

            await runBuildTask(ctx.container, { input: { ...input, ownerToken: "wrong-token" } });

            expect(ctx.notify.calls).toEqual([message(root.menuId)]);
        });

        it("is not sent again by an iteration that only repeats the post-release check", async () => {
            const ctx = await setup();
            const root = await createRoot(ctx.container, [link("link-root")]);
            await publishLatest(ctx.container, root.menuId);
            const input = await startBuild(ctx, { groupKeys: [root.menuId] });
            releaseHooks.afterRelease = async () => {
                await ctx.requests.update(root.menuId, { requestId: "request-at-release" });
                ctx.tasks.nextFailure = new Error("Task service failed.");
            };

            const responses = await runBuildTask(ctx.container, { input });

            expect(responses).toHaveLength(2);
            expect(ctx.notify.calls).toEqual([message(root.menuId)]);
        });

        it("does not fail the build when the message cannot be sent", async () => {
            const ctx = await setup();
            const { groupId } = await createGroup(ctx);
            ctx.notify.nextFailure = new Error("Websockets failed.");

            const responses = await build(ctx, { groupKeys: [groupId] });

            expect(responses.map(r => r.status)).toEqual([TaskResultStatus.DONE]);
            expect(ctx.notify.calls).toHaveLength(1);
            expect((await ctx.builds.listByGroup(groupId)).value).toHaveLength(2);
        });
    });
});
