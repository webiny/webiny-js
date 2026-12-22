import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { Container } from "@webiny/di";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { TestTemplateSettingsField } from "~tests/helpers/settings.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestExtraNodeType } from "~tests/helpers/buildNodeTypes.js";
import { buildFingerprintFailure } from "~tests/helpers/buildNodeTypes.js";
import { resetBuildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { createCopy } from "~tests/helpers/menus.js";
import { publishLatest } from "~tests/helpers/menus.js";
import { runBuildTask } from "~/testing/index.js";
import { NoopTaskService } from "~/testing/index.js";
import { FakeBuildTaskStatus } from "~/testing/index.js";
import { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { RebuildMenuUseCase } from "~/api/features/RebuildMenu/abstractions.js";
import { StopMenuBuildUseCase } from "~/api/features/StopMenuBuild/abstractions.js";
import { GetMenuBuildStatusUseCase } from "~/api/features/GetMenuBuildStatus/abstractions.js";
import { ListLatestMenusRepository } from "~/api/features/ListLatestMenus/abstractions.js";
import type { BuildGroupTaskInput } from "~/api/features/BuildGroupTask/types.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";

const link = (id: string): NavigationMenuNode => ({
    id,
    type: "testLink",
    title: id,
    data: { url: `/${id}`, ref: id },
    extensions: {},
    children: []
});

const registerTypes = (withExtra: boolean) => (c: Container) => {
    c.register(TestTemplateSettingsField);
    c.register(TestLinkNodeType);
    if (withExtra) {
        c.register(TestExtraNodeType);
    }
};

const setup = async (withExtra = false, permissions?: SecurityPermission[]) => {
    const { container } = await useHandler({
        register: registerTypes(withExtra),
        permissions
    }).handle();
    return {
        container,
        rebuild: container.resolve(RebuildMenuUseCase),
        stop: container.resolve(StopMenuBuildUseCase),
        getStatus: container.resolve(GetMenuBuildStatusUseCase),
        owners: container.resolve(GroupOwnerRepository),
        tasks: container.resolve(TaskService) as unknown as NoopTaskService,
        status: container.resolve(BuildTaskStatus) as unknown as FakeBuildTaskStatus
    };
};

type Context = Awaited<ReturnType<typeof setup>>;

const createGroup = async (ctx: Context) => {
    const created = await ctx.container
        .resolve(CreateMenuUseCase)
        .execute({ title: "Main", slug: "main", tree: [link("link-root")] });
    expect(created.isOk()).toBe(true);
    const root = created.value!.menu;
    await publishLatest(ctx.container, root.menuId);
    const copy = await createCopy(ctx.container, root.menuId, "de", [link("link-de")]);
    await publishLatest(ctx.container, copy.menuId);
    return { root, copy };
};

const runLastTask = (ctx: Context) => {
    const input = ctx.tasks.triggered[ctx.tasks.triggered.length - 1].input as BuildGroupTaskInput;
    return runBuildTask(ctx.container, { input });
};

describe("menu build status", () => {
    it("reads a never-built menu as idle, then outdated after a trigger that never ran", async () => {
        const ctx = await setup();
        const { root, copy } = await createGroup(ctx);

        const before = (await ctx.getStatus.execute({ menuId: root.menuId })).value!;
        expect(before.building).toBe(false);
        expect(before.outdated).toBe(false);
        expect(before.slugConflict).toBe(false);
        expect(before.nodeIssues).toEqual({});
        expect(before.targetTitles).toEqual({});
        expect(before.codeChanges).toEqual([]);
        const byMenu = Object.fromEntries(before.languages.map(item => [item.menuId, item]));
        expect(Object.keys(byMenu).sort()).toEqual([root.menuId, copy.menuId].sort());
        expect(byMenu[copy.menuId].language).toBe("de");
        expect(byMenu[root.menuId].language).toBeUndefined();
        expect(byMenu[root.menuId].builtAt).toBeUndefined();
        expect(byMenu[copy.menuId].builtAt).toBeUndefined();

        const rebuilt = await ctx.rebuild.execute({ menuId: root.menuId });
        expect(rebuilt.isOk()).toBe(true);
        expect(ctx.tasks.triggered).toHaveLength(1);

        const after = (await ctx.getStatus.execute({ menuId: root.menuId })).value!;
        expect(after.building).toBe(false);
        expect(after.outdated).toBe(true);
    });

    it("returns the persistence error, not a rejection, when a fingerprint starts throwing", async () => {
        const ctx = await setup();
        const { root } = await createGroup(ctx);
        await ctx.rebuild.execute({ menuId: root.menuId });
        await runLastTask(ctx);
        try {
            buildFingerprintFailure.enabled = true;
            const result = await ctx.getStatus.execute({ menuId: root.menuId });
            expect(result.isFail()).toBe(true);
            expect(result.error).toBeInstanceOf(NavigationMenuPersistenceError);
            expect(result.error?.message).toBe("Models read failed.");
        } finally {
            resetBuildNodeTypeCalls();
        }
        const recovered = await ctx.getStatus.execute({ menuId: root.menuId });
        expect(recovered.isOk()).toBe(true);
    });

    it("reports building while the task is active", async () => {
        const ctx = await setup();
        const { root } = await createGroup(ctx);
        await ctx.rebuild.execute({ menuId: root.menuId });
        ctx.status.active.set("task-1", true);
        const status = (await ctx.getStatus.execute({ menuId: root.menuId })).value!;
        expect(status.building).toBe(true);
        expect(status.outdated).toBe(false);
    });

    it("reports builtAt per language and no changes after a build run", async () => {
        const ctx = await setup();
        const { root, copy } = await createGroup(ctx);
        await ctx.rebuild.execute({ menuId: root.menuId });
        await runLastTask(ctx);

        const status = (await ctx.getStatus.execute({ menuId: copy.menuId })).value!;
        expect(status.building).toBe(false);
        expect(status.outdated).toBe(false);
        expect(status.codeChanges).toEqual([]);
        expect(status.nodeIssues).toEqual({});
        for (const item of status.languages) {
            expect(item.builtAt).toBeTruthy();
            expect(item.error).toBeUndefined();
        }
    });

    it("returns the node issues of the requested menu's build", async () => {
        const ctx = await setup();
        const created = await ctx.container.resolve(CreateMenuUseCase).execute({
            title: "Issues",
            slug: "issues",
            tree: [
                {
                    id: "node-bad-1",
                    type: "testLink",
                    title: "Bad",
                    data: { ref: "x", live: false },
                    extensions: {},
                    children: []
                },
                {
                    id: "node-good-1",
                    type: "testLink",
                    title: "Good",
                    data: { ref: "y", url: "/y", title: "Target" },
                    extensions: {},
                    children: []
                }
            ]
        });
        const menuId = created.value!.menu.menuId;
        await publishLatest(ctx.container, menuId);
        await ctx.rebuild.execute({ menuId });
        await runLastTask(ctx);
        const status = (await ctx.getStatus.execute({ menuId })).value!;
        expect(status.nodeIssues["node-bad-1"]).toEqual([{ code: "notLive" }]);
        expect(status.targetTitles).toEqual({
            "node-good-1": {
                type: "testLink",
                data: { ref: "y", url: "/y", title: "Target" },
                title: "Target"
            }
        });

        const builds = ctx.container.resolve(MenuBuildRepository);
        const build = (await builds.get({ slug: "issues" })).value!;
        await builds.save({ ...build, targetTitles: "{" });
        const corrupt = await ctx.getStatus.execute({ menuId });
        expect(corrupt.error).toBeInstanceOf(NavigationMenuPersistenceError);
    });

    it("names a used node type that is no longer registered in codeChanges", async () => {
        const ctx = await setup(true);
        const created = await ctx.container.resolve(CreateMenuUseCase).execute({
            title: "Main",
            slug: "main",
            tree: [
                link("link-root"),
                {
                    id: "extra-root",
                    type: "testExtra",
                    title: "Extra",
                    data: {},
                    extensions: {},
                    children: []
                }
            ]
        });
        expect(created.isOk()).toBe(true);
        const root = created.value!.menu;
        await publishLatest(ctx.container, root.menuId);
        await ctx.rebuild.execute({ menuId: root.menuId });
        await runLastTask(ctx);

        const later = await setup(false);
        const status = (await later.getStatus.execute({ menuId: root.menuId })).value!;
        expect(status.codeChanges).toEqual([{ part: "nodeTypes", names: ["testExtra"] }]);
    });

    it("lists no codeChanges for a node type registered after the build that the menu does not use", async () => {
        const ctx = await setup(false);
        const { root } = await createGroup(ctx);
        await ctx.rebuild.execute({ menuId: root.menuId });
        await runLastTask(ctx);

        const later = await setup(true);
        const status = (await later.getStatus.execute({ menuId: root.menuId })).value!;
        expect(status.codeChanges).toEqual([]);
    });

    it("shows an error recorded for the de copy on that language only", async () => {
        const ctx = await setup();
        const { root, copy } = await createGroup(ctx);
        await ctx.rebuild.execute({ menuId: root.menuId });
        await runLastTask(ctx);
        const error = { message: "Node type failed.", at: "2026-12-03T10:00:00.000Z" };
        await ctx.owners.update(root.menuId, { buildErrors: { [copy.menuId]: error } });

        const status = (await ctx.getStatus.execute({ menuId: root.menuId })).value!;
        const byMenu = Object.fromEntries(status.languages.map(item => [item.menuId, item]));
        expect(byMenu[copy.menuId].error).toEqual(error);
        expect(byMenu[root.menuId].error).toBeUndefined();
    });

    it("stops a running build: clears the owner and aborts the task", async () => {
        const ctx = await setup();
        const { root } = await createGroup(ctx);
        await ctx.rebuild.execute({ menuId: root.menuId });
        ctx.status.active.set("task-1", true);
        expect((await ctx.getStatus.execute({ menuId: root.menuId })).value!.building).toBe(true);

        const stopped = await ctx.stop.execute({ menuId: root.menuId });
        expect(stopped.isOk()).toBe(true);
        const owner = (await ctx.owners.get(root.menuId)).value!;
        expect(owner.ownerToken).toBeUndefined();
        expect(owner.buildTaskId).toBeUndefined();
        expect(ctx.tasks.aborted).toEqual(["task-1"]);
        expect((await ctx.getStatus.execute({ menuId: root.menuId })).value!.building).toBe(false);
    });

    it("reads a stopped build as stopped, with the stopped request on the owner", async () => {
        const ctx = await setup();
        const { root } = await createGroup(ctx);
        await ctx.rebuild.execute({ menuId: root.menuId });
        ctx.status.active.set("task-1", true);

        const stopped = await ctx.stop.execute({ menuId: root.menuId });
        expect(stopped.isOk()).toBe(true);
        const owner = (await ctx.owners.get(root.menuId)).value!;
        expect(owner.stoppedRequestId).toBeTruthy();

        const status = (await ctx.getStatus.execute({ menuId: root.menuId })).value!;
        expect(status.outdated).toBe(true);
        expect(status.stopReason).toBe("stopped");
    });

    it("reads a dead build (owner token kept, stale heartbeat) as interrupted", async () => {
        const ctx = await setup();
        const { root } = await createGroup(ctx);
        await ctx.rebuild.execute({ menuId: root.menuId });
        ctx.status.active.set("task-1", true);
        await ctx.owners.update(root.menuId, { heartbeatAt: "2020-01-01T00:00:00.000Z" });

        const owner = (await ctx.owners.get(root.menuId)).value!;
        expect(owner.ownerToken).toBeTruthy();
        expect(owner.stoppedRequestId).toBeUndefined();
        const status = (await ctx.getStatus.execute({ menuId: root.menuId })).value!;
        expect(status.building).toBe(false);
        expect(status.outdated).toBe(true);
        expect(status.stopReason).toBe("interrupted");
    });

    it("reads a new request after a stop as interrupted, not stopped", async () => {
        const ctx = await setup();
        const { root } = await createGroup(ctx);
        await ctx.rebuild.execute({ menuId: root.menuId });
        ctx.status.active.set("task-1", true);
        await ctx.stop.execute({ menuId: root.menuId });
        expect((await ctx.getStatus.execute({ menuId: root.menuId })).value!.stopReason).toBe(
            "stopped"
        );

        await ctx.rebuild.execute({ menuId: root.menuId });
        const status = (await ctx.getStatus.execute({ menuId: root.menuId })).value!;
        expect(status.building).toBe(false);
        expect(status.outdated).toBe(true);
        expect(status.stopReason).toBe("interrupted");
    });

    it("has no stop reason without a request, while building or after a finished build", async () => {
        const ctx = await setup();
        const { root } = await createGroup(ctx);
        expect((await ctx.getStatus.execute({ menuId: root.menuId })).value!.stopReason).toBeNull();

        await ctx.rebuild.execute({ menuId: root.menuId });
        ctx.status.active.set("task-1", true);
        expect((await ctx.getStatus.execute({ menuId: root.menuId })).value!.stopReason).toBeNull();

        ctx.status.active.set("task-1", false);
        await runLastTask(ctx);
        const status = (await ctx.getStatus.execute({ menuId: root.menuId })).value!;
        expect(status.outdated).toBe(false);
        expect(status.stopReason).toBeNull();
    });

    it("stops without a request record and stores no stopped request", async () => {
        const ctx = await setup();
        const { root } = await createGroup(ctx);
        await ctx.owners.update(root.menuId, {
            ownerToken: "token-1",
            heartbeatAt: new Date().toISOString()
        });

        const stopped = await ctx.stop.execute({ menuId: root.menuId });
        expect(stopped.isOk()).toBe(true);
        const owner = (await ctx.owners.get(root.menuId)).value!;
        expect(owner.ownerToken).toBeUndefined();
        expect(owner.stoppedRequestId).toBeUndefined();
    });

    it("lists the latest revisions of menus in one call", async () => {
        const ctx = await setup();
        const { root, copy } = await createGroup(ctx);
        const listed = await ctx.container
            .resolve(ListLatestMenusRepository)
            .execute([root.menuId, copy.menuId]);
        expect(listed.value!.map(menu => menu.menuId).sort()).toEqual(
            [root.menuId, copy.menuId].sort()
        );
        expect((await ctx.container.resolve(ListLatestMenusRepository).execute([])).value).toEqual(
            []
        );
    });

    it("refuses every operation without menu permissions", async () => {
        const ctx = await setup(false, [{ name: "navigationMenus.menu", rwd: "r" }]);
        const { root } = await createGroup(await setup());
        const edit = await ctx.rebuild.execute({ menuId: root.menuId });
        expect(edit.isFail()).toBe(true);
        expect(edit.error).toBeInstanceOf(NavigationMenuNotAuthorizedError);
        const stopped = await ctx.stop.execute({ menuId: root.menuId });
        expect(stopped.error).toBeInstanceOf(NavigationMenuNotAuthorizedError);

        const none = await setup(false, [{ name: "navigationMenus.settings", rwd: "rwd" }]);
        const read = await none.getStatus.execute({ menuId: root.menuId });
        expect(read.error).toBeInstanceOf(NavigationMenuNotAuthorizedError);
    });
});
