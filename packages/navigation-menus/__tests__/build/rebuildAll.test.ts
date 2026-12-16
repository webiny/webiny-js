import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { TaskDefinition } from "@webiny/api-core/exports/api/tasks.js";
import { TaskResultStatus } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { NoopTaskService } from "~/testing/index.js";
import type { BuildGroupTaskInput } from "~/api/features/BuildGroupTask/types.js";
import { runRebuildAllTask } from "~tests/helpers/runRebuildAllTask.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { GetNavigationSettingsUseCase } from "~/api/features/GetNavigationSettings/abstractions/index.js";
import { UpdateNavigationSettingsUseCase } from "~/api/features/UpdateNavigationSettings/abstractions/index.js";
import { RebuildAllMenusUseCase } from "~/api/features/RebuildAllMenus/abstractions.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import { SyncStateRepository } from "~/api/features/SyncStates/abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { GroupRequestRepository } from "~/api/features/GroupRequests/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import type { NavigationMenuGroupCreateInput } from "~/api/domain/NavigationMenuGroup.js";
import type { NavigationMenuGroupPatch } from "~/api/domain/NavigationMenuGroup.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NAVIGATION_MENUS_BUILD_TASK } from "~/api/domain/constants.js";
import { NAVIGATION_MENUS_REBUILD_ALL_TASK } from "~/api/domain/constants.js";
import { REBUILD_ALL_GROUP_KEY } from "~/api/domain/constants.js";
import type { RebuildAllTaskInput } from "~/api/features/RebuildAllTask/types.js";
import type { NavigationMenuBuild } from "~/api/domain/NavigationMenuBuild.js";

interface ListPageHooks {
    /** Called before every `MenuGroupRepository.listPage`, with the 1-based call number. */
    onListPage: ((call: number) => Promise<void>) | null;
    calls: number;
}

const hooks: ListPageHooks = { onListPage: null, calls: 0 };

class HookedMenuGroupRepositoryImpl implements MenuGroupRepository.Interface {
    constructor(private readonly decoratee: MenuGroupRepository.Interface) {}

    get(groupId: string) {
        return this.decoratee.get(groupId);
    }

    findBySlug(slug: string) {
        return this.decoratee.findBySlug(slug);
    }

    listByGroupIds(groupIds: string[]) {
        return this.decoratee.listByGroupIds(groupIds);
    }

    getMany(groupIds: string[]) {
        return this.decoratee.getMany(groupIds);
    }

    async listPage(after: string | undefined, limit: number) {
        hooks.calls++;
        await hooks.onListPage?.(hooks.calls);
        return this.decoratee.listPage(after, limit);
    }

    create(group: NavigationMenuGroupCreateInput) {
        return this.decoratee.create(group);
    }

    updateSlug(groupId: string, slug: string) {
        return this.decoratee.updateSlug(groupId, slug);
    }

    update(groupId: string, patch: NavigationMenuGroupPatch) {
        return this.decoratee.update(groupId, patch);
    }

    delete(groupId: string) {
        return this.decoratee.delete(groupId);
    }
}

const HookedMenuGroupRepository = MenuGroupRepository.createDecorator({
    decorator: HookedMenuGroupRepositoryImpl,
    dependencies: []
});

const setup = async (params?: Parameters<typeof useHandler>[0]) => {
    hooks.onListPage = null;
    hooks.calls = 0;
    const { container } = await useHandler({
        ...params,
        register: c => {
            c.registerDecorator(HookedMenuGroupRepository);
            params?.register?.(c);
        }
    }).handle();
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
        .map(task => task.input as BuildGroupTaskInput)
        .map(input => input.groupKey)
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
        const triggeredInput = ctx.tasks.triggered[0].input as RebuildAllTaskInput;
        expect(triggeredInput.groupKey).toBe(REBUILD_ALL_GROUP_KEY);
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
        expect((await ctx.builds.save(buildOf(groupId, groupId, "kept"))).isOk()).toBe(true);
        expect((await ctx.builds.save(buildOf("ghost-menu", "ghost-group", "ghost"))).isOk()).toBe(
            true
        );
        expect(
            (await ctx.builds.save(buildOf("ghost-copy", "ghost-group", "ghost", "de"))).isOk()
        ).toBe(true);
        for (const menuId of [groupId, "ghost-menu", "ghost-copy"]) {
            expect((await ctx.syncStates.update(menuId, { systemWatchIds: ["x"] })).isOk()).toBe(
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

    it("keeps a build saved by another group under an orphan's key before the delete phase", async () => {
        const ctx = await setup();
        const [newGroupId] = await createGroups(ctx, ["fresh"]);
        expect((await ctx.builds.save(buildOf("ghost-menu", "ghost-group", "ghost"))).isOk()).toBe(
            true
        );
        expect((await ctx.syncStates.update(newGroupId, { systemWatchIds: ["x"] })).isOk()).toBe(
            true
        );
        const input = await startRebuildAll(ctx);

        // Close to timeout after the sweep page (the second check): the orphan is collected.
        let checks = 0;
        const responses = await runRebuildAllTask(ctx.container, {
            input,
            isCloseToTimeout: () => ++checks === 2,
            beforeIteration: async () => {
                const saved = await ctx.builds.save(buildOf(newGroupId, newGroupId, "ghost"));
                expect(saved.isOk()).toBe(true);
            }
        });
        expect(responses[0].status).toBe(TaskResultStatus.CONTINUE);
        const continued = responses[0] as TaskDefinition.ResultContinue<RebuildAllTaskInput>;
        expect(continued.input.orphanBuilds).toHaveLength(1);
        expect(responses[responses.length - 1].status).toBe(TaskResultStatus.DONE);

        const kept = (await ctx.builds.get({ slug: "ghost" })).value;
        expect(kept?.groupId).toBe(newGroupId);
        const states = (await ctx.syncStates.getMany([newGroupId])).value!;
        expect(states.map(s => s.menuId)).toEqual([newGroupId]);
    });

    it("deletes the sync state of an orphan's menu that has no settings record even when another group took its build", async () => {
        const ctx = await setup();
        const [newGroupId] = await createGroups(ctx, ["fresh"]);
        expect((await ctx.builds.save(buildOf("ghost-menu", "ghost-group", "ghost"))).isOk()).toBe(
            true
        );
        for (const menuId of ["ghost-menu", newGroupId]) {
            expect((await ctx.syncStates.update(menuId, { systemWatchIds: ["x"] })).isOk()).toBe(
                true
            );
        }
        const input = await startRebuildAll(ctx);

        let checks = 0;
        const responses = await runRebuildAllTask(ctx.container, {
            input,
            isCloseToTimeout: () => ++checks === 2,
            beforeIteration: async () => {
                const saved = await ctx.builds.save(buildOf(newGroupId, newGroupId, "ghost"));
                expect(saved.isOk()).toBe(true);
            }
        });
        expect(responses[responses.length - 1].status).toBe(TaskResultStatus.DONE);

        expect((await ctx.builds.get({ slug: "ghost" })).value?.groupId).toBe(newGroupId);
        const states = (await ctx.syncStates.getMany(["ghost-menu", newGroupId])).value!;
        expect(states.map(s => s.menuId)).toEqual([newGroupId]);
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

    it("stops paging when the owner token is no longer ours", async () => {
        const ctx = await setup();
        await createGroups(ctx, ["one", "two", "three"]);
        const input = await startRebuildAll(ctx);
        ctx.tasks.triggered.length = 0;

        hooks.onListPage = async call => {
            if (call === 2) {
                await ctx.owners.update(REBUILD_ALL_GROUP_KEY, { ownerToken: "someone-else" });
            }
        };
        const responses = await runRebuildAllTask(ctx.container, {
            input: { ...input, pageSize: 1 }
        });
        expect(responses.map(r => r.status)).toEqual([TaskResultStatus.DONE]);
        expect(groupTasks(ctx)).toHaveLength(2);
        expect(hooks.calls).toBe(2);
    });

    it("repeats only the post-release check after a failure, so a late request is not lost", async () => {
        const ctx = await setup();
        await createGroups(ctx, ["one"]);
        const input = await startRebuildAll(ctx);
        const first = await runRebuildAllTask(ctx.container, { input });
        expect(first.map(r => r.status)).toEqual([TaskResultStatus.DONE]);

        // A request arrives after the release; the next trigger attempt fails once.
        const requests = ctx.container.resolve(GroupRequestRepository);
        expect((await requests.update(REBUILD_ALL_GROUP_KEY, { requestId: "late" })).isOk()).toBe(
            true
        );
        ctx.tasks.triggered.length = 0;
        ctx.tasks.nextFailure = new Error("Trigger failed.");
        hooks.calls = 0;

        const responses = await runRebuildAllTask(ctx.container, {
            input: { ...input, requestId: "old", released: true }
        });
        expect(responses.map(r => r.status)).toEqual([
            TaskResultStatus.CONTINUE,
            TaskResultStatus.DONE
        ]);
        const continued = responses[0] as TaskDefinition.ResultContinue<RebuildAllTaskInput>;
        expect(continued.input.released).toBe(true);
        expect(ctx.tasks.triggered.map(t => t.definition)).toEqual([
            NAVIGATION_MENUS_REBUILD_ALL_TASK
        ]);
        // No pass ran: no group page was read.
        expect(hooks.calls).toBe(0);
    });
});
