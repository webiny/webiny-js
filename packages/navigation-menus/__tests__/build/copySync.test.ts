import { describe, it, expect, beforeEach } from "vitest";
import { Result } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { TaskResultStatus } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import {
    TestLinkNodeType,
    TestPageNodeType,
    buildNodeTypeCalls,
    resetBuildNodeTypeCalls,
    testPageTranslations
} from "~tests/helpers/buildNodeTypes.js";
import { publishLatest, tokenOf } from "~tests/helpers/menus.js";
import { runBuildTask, NoopTaskService } from "~/testing/index.js";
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
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions.js";
import { CreateMenuCopyUseCase } from "~/api/features/CreateMenuCopy/abstractions.js";
import { UpdateMenuUseCase } from "~/api/features/UpdateMenu/abstractions.js";
import type { BuildGroupTaskInput } from "~/api/features/BuildGroupTask/types.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type {
    NavigationMenuSettingsRecord,
    NavigationMenuSettingsStorageInput,
    NavigationMenuSyncMode
} from "~/api/domain/NavigationMenuSettingsRecord.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";

interface WriteFailures {
    /** While set, `WriteMenuBySystemUseCase` fails without writing. */
    enabled: boolean;
}

const writeFailures: WriteFailures = { enabled: false };

class FailingWriteMenuBySystem implements WriteMenuBySystemUseCase.Interface {
    constructor(private readonly decoratee: WriteMenuBySystemUseCase.Interface) {}

    async execute(input: WriteMenuBySystemUseCase.Input) {
        if (writeFailures.enabled) {
            return Result.fail(NavigationMenuPersistenceError.from(new Error("Write failed.")));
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
            c.registerDecorator(FailingWriteMenuBySystemDecorator);
            c.registerDecorator(HookedListLatestMenusDecorator);
            c.registerDecorator(LaggingMenuSettingsRecordsDecorator);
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
    syncMode: NavigationMenuSyncMode
): Promise<NavigationMenu> => {
    const result = await ctx.container
        .resolve(CreateMenuCopyUseCase)
        .execute({ menuId: ctx.root.menuId, language: "de", syncMode });
    expect(result.isOk()).toBe(true);
    return result.value!.menu;
};

/** Triggers a build of the group and runs the last started task. */
const build = async (ctx: Context, options: Omit<RunBuildTaskOptions, "input"> = {}) => {
    const triggered = await ctx.trigger.execute({ groupKeys: [ctx.groupId] });
    expect(triggered.isOk()).toBe(true);
    const input = ctx.tasks.triggered[ctx.tasks.triggered.length - 1].input as BuildGroupTaskInput;
    return runBuildTask(ctx.container, { input, ...options });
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
        latestHooks.beforeNext = null;
        listLag.stale = [];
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
        expect((triggered.input as BuildGroupTaskInput).groupKey).toBe(ctx.groupId);

        await runBuildTask(ctx.container, { input: triggered.input as BuildGroupTaskInput });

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
        expect(stale.error!.code).toBe("NAVIGATION_MENU_STALE");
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
