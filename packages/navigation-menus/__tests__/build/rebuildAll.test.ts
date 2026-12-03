import { describe, it, expect } from "vitest";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { TaskResultStatus } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { NoopTaskService } from "~tests/helpers/NoopTaskService.js";
import { runRebuildAllTask } from "~tests/helpers/runRebuildAllTask.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions.js";
import { GetNavigationSettingsUseCase } from "~/api/features/GetNavigationSettings/abstractions.js";
import { UpdateNavigationSettingsUseCase } from "~/api/features/UpdateNavigationSettings/abstractions.js";
import { RebuildAllMenusUseCase } from "~/api/features/RebuildAllMenus/abstractions.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import { SyncStateRepository } from "~/api/features/SyncStates/abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import {
    NAVIGATION_MENUS_BUILD_TASK,
    NAVIGATION_MENUS_REBUILD_ALL_TASK,
    REBUILD_ALL_GROUP_KEY
} from "~/api/domain/constants.js";
import type { RebuildAllTaskInput } from "~/api/features/RebuildAllTask/types.js";
import type { NavigationMenuBuild } from "~/api/domain/NavigationMenuBuild.js";

const setup = async (params?: Parameters<typeof useHandler>[0]) => {
    const { container } = await useHandler(params).handle();
    return {
        container,
        rebuildAll: container.resolve(RebuildAllMenusUseCase),
        builds: container.resolve(MenuBuildRepository),
        syncStates: container.resolve(SyncStateRepository),
        owners: container.resolve(GroupOwnerRepository),
        tasks: container.resolve(TaskService) as unknown as NoopTaskService
    };
};

type Context = Awaited<ReturnType<typeof setup>>;

const createGroups = async (ctx: Context, slugs: string[]): Promise<string[]> => {
    const ids: string[] = [];
    for (const slug of slugs) {
        const created = await ctx.container
            .resolve(CreateMenuUseCase)
            .execute({ title: slug, slug });
        expect(created.isOk()).toBe(true);
        ids.push(created.value!.menu.menuId);
    }
    return ids;
};

const buildOf = (
    menuId: string,
    groupId: string,
    slug: string,
    language?: string
): NavigationMenuBuild => ({
    menuId,
    groupId,
    slug,
    language,
    fingerprint: { nodeTypes: {}, nodeFields: "", settings: "", contributions: {} },
    resolvedTree: [],
    nodeIssues: {},
    builtAt: new Date().toISOString()
});

const startRebuildAll = async (ctx: Context): Promise<RebuildAllTaskInput> => {
    ctx.tasks.triggered.length = 0;
    const result = await ctx.rebuildAll.execute();
    expect(result.isOk()).toBe(true);
    expect(ctx.tasks.triggered).toHaveLength(1);
    expect(ctx.tasks.triggered[0].definition).toBe(NAVIGATION_MENUS_REBUILD_ALL_TASK);
    return ctx.tasks.triggered[0].input as RebuildAllTaskInput;
};

const groupTasks = (ctx: Context): string[] => {
    return ctx.tasks.triggered
        .filter(task => task.definition === NAVIGATION_MENUS_BUILD_TASK)
        .map(task => (task.input as { groupKey: string }).groupKey)
        .sort();
};

describe("rebuild all menus", () => {
    it("starts the rebuild-all task when the settings are saved", async () => {
        const ctx = await setup();
        const settings = (await ctx.container.resolve(GetNavigationSettingsUseCase).execute())
            .value!;
        const saved = await ctx.container
            .resolve(UpdateNavigationSettingsUseCase)
            .execute({ hash: settings.hash, global: { baseUrl: "https://a.com" } });
        expect(saved.isOk()).toBe(true);

        expect(ctx.tasks.triggered).toHaveLength(1);
        expect(ctx.tasks.triggered[0].definition).toBe(NAVIGATION_MENUS_REBUILD_ALL_TASK);
        expect((ctx.tasks.triggered[0].input as RebuildAllTaskInput).groupKey).toBe(
            REBUILD_ALL_GROUP_KEY
        );
    });

    it("fails without the settings edit permission", async () => {
        const ctx = await setup({
            permissions: [
                { name: "navigationMenus.menu", rwd: "rwd", pw: "pu" },
                { name: "navigationMenus.settings", rwd: "r" }
            ]
        });
        const result = await ctx.rebuildAll.execute();
        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(NavigationMenuNotAuthorizedError);
        expect(ctx.tasks.triggered).toHaveLength(0);
    });

    it("triggers a build for every group and releases the owner", async () => {
        const ctx = await setup();
        const groupIds = await createGroups(ctx, ["one", "two", "three"]);
        const input = await startRebuildAll(ctx);
        ctx.tasks.triggered.length = 0;

        const responses = await runRebuildAllTask(ctx.container, { input });
        expect(responses.map(r => r.status)).toEqual([TaskResultStatus.DONE]);
        expect(groupTasks(ctx)).toEqual([...groupIds].sort());

        const owner = (await ctx.owners.get(REBUILD_ALL_GROUP_KEY)).value!;
        expect(owner.ownerToken).toBeUndefined();
    });

    it("deletes builds and sync states whose group is gone, and keeps the others", async () => {
        const ctx = await setup();
        const [groupId] = await createGroups(ctx, ["kept"]);
        expect(
            (await ctx.builds.save(buildOf(groupId, groupId, "kept"))).isOk()
        ).toBe(true);
        expect(
            (await ctx.builds.save(buildOf("ghost-menu", "ghost-group", "ghost"))).isOk()
        ).toBe(true);
        expect(
            (await ctx.builds.save(buildOf("ghost-copy", "ghost-group", "ghost", "de"))).isOk()
        ).toBe(true);
        for (const menuId of [groupId, "ghost-menu", "ghost-copy"]) {
            expect((await ctx.syncStates.save({ menuId, systemWatchIds: ["x"] })).isOk()).toBe(
                true
            );
        }
        const input = await startRebuildAll(ctx);

        const responses = await runRebuildAllTask(ctx.container, {
            input: { ...input, pageSize: 1 }
        });
        expect(responses[responses.length - 1].status).toBe(TaskResultStatus.DONE);

        expect((await ctx.builds.get({ slug: "kept" })).value).not.toBeNull();
        expect((await ctx.builds.get({ slug: "ghost" })).value).toBeNull();
        expect((await ctx.builds.get({ slug: "ghost", language: "de" })).value).toBeNull();
        const states = (await ctx.syncStates.getMany([groupId, "ghost-menu", "ghost-copy"])).value!;
        expect(states.map(s => s.menuId)).toEqual([groupId]);
    });

    it("resumes at its cursor after a close to timeout and still triggers every group", async () => {
        const ctx = await setup();
        const groupIds = await createGroups(ctx, ["one", "two", "three"]);
        const input = await startRebuildAll(ctx);
        ctx.tasks.triggered.length = 0;

        let checks = 0;
        const responses = await runRebuildAllTask(ctx.container, {
            input: { ...input, pageSize: 1 },
            isCloseToTimeout: () => ++checks === 1
        });
        expect(responses[0].status).toBe(TaskResultStatus.CONTINUE);
        expect(responses[responses.length - 1].status).toBe(TaskResultStatus.DONE);
        expect(groupTasks(ctx)).toEqual([...groupIds].sort());
    });
});
