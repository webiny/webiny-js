import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import type { Container } from "@webiny/di";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { HookedMenuTreeValidator } from "~tests/helpers/validatorHook.js";
import { validatorHook } from "~tests/helpers/validatorHook.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestPageNodeType } from "~tests/helpers/buildNodeTypes.js";
import { resetBuildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { testPageTranslations } from "~tests/helpers/buildNodeTypes.js";
import { publishLatest } from "~tests/helpers/menus.js";
import { tokenOf } from "~tests/helpers/menus.js";
import { runBuildTask } from "~/testing/index.js";
import { NoopTaskService } from "~/testing/index.js";
import type { BuildGroupTaskInput } from "~/api/features/BuildGroupTask/types.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { CreateMenuCopyUseCase } from "~/api/features/CreateMenuCopy/abstractions.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { GroupRequestRepository } from "~/api/features/GroupRequests/abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { UpdateMenuRepository } from "~/api/features/UpdateMenu/abstractions/index.js";
import { UpdateMenuUseCase } from "~/api/features/UpdateMenu/abstractions/index.js";
import { GetMenuUseCase } from "~/api/features/GetMenu/abstractions/index.js";
import { SyncMenuCopyUseCase } from "~/api/features/SyncMenuCopy/abstractions.js";
import { RestoreMenuNodesUseCase } from "~/api/features/RestoreMenuNodes/abstractions.js";
import { WriteMenuBySystemUseCase } from "~/api/features/WriteMenuBySystem/abstractions.js";
import { FlatNodes } from "~/api/domain/FlatNodes.js";
import { MAX_TOTAL_NODES } from "~/api/domain/constants.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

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

const registerNodeTypes = (container: Container) => {
    container.register(TestLinkNodeType);
    container.register(TestPageNodeType);
};

const setup = async () => {
    const { container } = await useHandler({
        register: c => {
            registerNodeTypes(c);
            c.registerDecorator(HookedMenuTreeValidator);
        }
    }).handle();
    const root = (
        await container
            .resolve(CreateMenuUseCase)
            .execute({ title: "Main", slug: "main", language: "en", tree: rootTree })
    ).value!.menu;
    await publishLatest(container, root.menuId);
    const copy = (
        await container
            .resolve(CreateMenuCopyUseCase)
            .execute({ menuId: root.menuId, language: "de", syncMode: "draft" })
    ).value!.menu;
    return {
        container,
        root,
        copy,
        tasks: container.resolve(TaskService) as unknown as NoopTaskService
    };
};

type Context = Awaited<ReturnType<typeof setup>>;

const runLastTask = async (ctx: Context) => {
    const input = ctx.tasks.triggered[ctx.tasks.triggered.length - 1].input as BuildGroupTaskInput;
    return runBuildTask(ctx.container, { input });
};

const latestTree = async (ctx: Context, menuId: string) =>
    (await ctx.container.resolve(GetMenuUseCase).execute({ menuId })).value!.menu.tree;

/** The copy's editor removes "Home", which leaves a tombstone. */
const removeHome = async (ctx: Context) => {
    const tree = await latestTree(ctx, ctx.copy.menuId);
    const saved = await ctx.container.resolve(UpdateMenuUseCase).execute({
        menuId: ctx.copy.menuId,
        token: await tokenOf(ctx.container, ctx.copy.menuId),
        tree: tree.filter(node => node.id !== "node-bbbbbb")
    });
    expect(saved.isOk()).toBe(true);
};

describe("Sync now and restore from source", () => {
    beforeEach(() => {
        resetBuildNodeTypeCalls();
        validatorHook.beforeNext = null;
        testPageTranslations["page-1"] = { de: "page-1-de" };
    });

    it("syncs a copy whose root has not changed when sync is requested", async () => {
        const ctx = await setup();
        const trigger = ctx.container.resolve(TriggerGroupBuild);
        await trigger.execute({ groupKeys: [ctx.root.menuId] });
        await runLastTask(ctx);

        const before = (
            await ctx.container.resolve(GetMenuUseCase).execute({ menuId: ctx.copy.menuId })
        ).value!.menu;
        const missing = before.tree.filter(node => node.id !== "node-bbbbbb");
        const written = await ctx.container
            .resolve(UpdateMenuRepository)
            .execute({ menuId: ctx.copy.menuId, nodes: FlatNodes.flatten(missing) });
        expect(written.isOk()).toBe(true);
        const lacking = written.value!;

        await trigger.execute({ groupKeys: [ctx.root.menuId] });
        await runLastTask(ctx);
        const untouched = await latestTree(ctx, ctx.copy.menuId);
        expect(untouched.map(node => node.id)).toEqual(["node-aaaaaa"]);
        const afterBuild = (
            await ctx.container.resolve(GetMenuUseCase).execute({ menuId: ctx.copy.menuId })
        ).value!.menu;
        expect(afterBuild.id).toBe(lacking.id);
        expect(afterBuild.savedOn).toBe(lacking.savedOn);

        const synced = await ctx.container.resolve(SyncMenuCopyUseCase).execute(ctx.copy.menuId);
        expect(synced.isOk()).toBe(true);
        await runLastTask(ctx);

        const after = (
            await ctx.container.resolve(GetMenuUseCase).execute({ menuId: ctx.copy.menuId })
        ).value!.menu;
        expect(after.tree.map(node => node.id)).toEqual(["node-aaaaaa", "node-bbbbbb"]);
        expect(after.savedOn).not.toBe(lacking.savedOn);
        const requestedAt = (
            await ctx.container.resolve(GroupRequestRepository).get(ctx.root.menuId)
        ).value!.syncRequestedAt[ctx.copy.menuId];
        const owner = (await ctx.container.resolve(GroupOwnerRepository).get(ctx.root.menuId))
            .value!;
        expect(owner.syncHandledAt[ctx.copy.menuId]).toBe(requestedAt);
    });

    it("returns the trigger failure of a sync request", async () => {
        const ctx = await setup();
        ctx.tasks.nextFailure = new Error("No task.");

        const synced = await ctx.container.resolve(SyncMenuCopyUseCase).execute(ctx.copy.menuId);

        expect(synced.isFail()).toBe(true);
        expect(synced.error!.code).toBe("NavigationMenus/Menu/PersistenceError");
    });

    it("refuses a sync request for a root and an unknown menu", async () => {
        const ctx = await setup();
        const sync = ctx.container.resolve(SyncMenuCopyUseCase);

        const root = await sync.execute(ctx.root.menuId);
        expect(root.error!.code).toBe("NavigationMenus/Menu/NotACopy");
        const missing = await sync.execute("nope");
        expect(missing.error!.code).toBe("NavigationMenus/Menu/NotFound");
    });

    it("brings a restored tombstone back after the next build", async () => {
        const ctx = await setup();
        await removeHome(ctx);

        const restored = await ctx.container.resolve(RestoreMenuNodesUseCase).execute({
            menuId: ctx.copy.menuId,
            nodeIds: ["node-bbbbbb"],
            token: await tokenOf(ctx.container, ctx.copy.menuId)
        });
        expect(restored.isOk()).toBe(true);
        expect(restored.value!.menu.tree.map(node => node.id)).toEqual([
            "node-aaaaaa",
            "node-bbbbbb"
        ]);
        expect(restored.value!.menu.tree[1]).toMatchObject({
            excludedFromSync: true,
            restorePending: true
        });
        expect(restored.value!.token.latestRevisionId).toBe(restored.value!.menu.id);

        const reloaded = await latestTree(ctx, ctx.copy.menuId);
        expect(reloaded[1].restorePending).toBe(true);

        await runLastTask(ctx);

        const tree = await latestTree(ctx, ctx.copy.menuId);
        expect(tree.map(node => node.id)).toEqual(["node-aaaaaa", "node-bbbbbb"]);
        expect(tree[1].excludedFromSync).toBeFalsy();
        expect(tree[1].restorePending).toBeUndefined();
        expect(tree[1].sourceNodeId).toBe("node-bbbbbb");
        expect(tree[1].changedBySync).toBe(true);
    });

    it("refuses a restore when a sync wrote the copy after the token check", async () => {
        const ctx = await setup();
        const { menuId } = ctx.copy;
        await removeHome(ctx);
        const token = await tokenOf(ctx.container, menuId);
        const [about] = await latestTree(ctx, menuId);
        // Its writes leave the read cache of the container under test alone.
        const other = await useHandler({ register: registerNodeTypes }).handle();
        validatorHook.beforeNext = async () => {
            const synced = await other.container.resolve(WriteMenuBySystemUseCase).execute({
                menuId,
                systemStamp: "stamp-1",
                content: {
                    tree: [{ ...about, title: "Synced" }],
                    base: { revisionId: token.latestRevisionId, savedOn: token.savedOn }
                }
            });
            expect(synced.isOk()).toBe(true);
        };

        const result = await ctx.container
            .resolve(RestoreMenuNodesUseCase)
            .execute({ menuId, nodeIds: ["node-bbbbbb"], token });

        expect(result.error).toMatchObject({
            code: "NavigationMenus/Menu/Stale",
            data: { cause: "sync" }
        });
        const stored = await other.container.resolve(GetMenuUseCase).execute({ menuId });
        expect(stored.value!.menu.tree.map(node => node.title)).toEqual(["Synced"]);
    });

    it("restores a restore-pending tombstone again without a write or a sync", async () => {
        const ctx = await setup();
        await removeHome(ctx);
        const restore = ctx.container.resolve(RestoreMenuNodesUseCase);
        const first = await restore.execute({
            menuId: ctx.copy.menuId,
            nodeIds: ["node-bbbbbb"],
            token: await tokenOf(ctx.container, ctx.copy.menuId)
        });
        expect(first.isOk()).toBe(true);
        const triggered = ctx.tasks.triggered.length;

        const second = await restore.execute({
            menuId: ctx.copy.menuId,
            nodeIds: ["node-bbbbbb"],
            token: first.value!.token
        });

        expect(second.isOk()).toBe(true);
        expect(ctx.tasks.triggered.length).toBe(triggered);
        expect(second.value!.menu.savedOn).toBe(first.value!.menu.savedOn);
        expect(second.value!.menu.tree).toEqual(first.value!.menu.tree);
        expect(second.value!.token).toEqual(first.value!.token);
    });

    it("flags only the tombstones that are not restore pending yet", async () => {
        const ctx = await setup();
        const tree = await latestTree(ctx, ctx.copy.menuId);
        const removed = await ctx.container.resolve(UpdateMenuUseCase).execute({
            menuId: ctx.copy.menuId,
            token: await tokenOf(ctx.container, ctx.copy.menuId),
            tree: tree.filter(node => node.id === "node-zzzzzz")
        });
        expect(removed.isOk()).toBe(true);
        const restore = ctx.container.resolve(RestoreMenuNodesUseCase);
        const first = await restore.execute({
            menuId: ctx.copy.menuId,
            nodeIds: ["node-bbbbbb"],
            token: removed.value!.token
        });
        const triggered = ctx.tasks.triggered.length;

        const second = await restore.execute({
            menuId: ctx.copy.menuId,
            nodeIds: ["node-aaaaaa", "node-bbbbbb"],
            token: first.value!.token
        });

        expect(second.isOk()).toBe(true);
        expect(ctx.tasks.triggered.length).toBe(triggered + 1);
        expect(second.value!.menu.tree.map(node => [node.id, node.restorePending])).toEqual([
            ["node-aaaaaa", true],
            ["node-bbbbbb", true]
        ]);
    });

    it("keeps the restore pending flag through an editor save", async () => {
        const ctx = await setup();
        await removeHome(ctx);
        const restored = await ctx.container.resolve(RestoreMenuNodesUseCase).execute({
            menuId: ctx.copy.menuId,
            nodeIds: ["node-bbbbbb"],
            token: await tokenOf(ctx.container, ctx.copy.menuId)
        });
        expect(restored.isOk()).toBe(true);

        const tree = restored.value!.menu.tree.map(node => ({
            ...node,
            title: node.id === "node-aaaaaa" ? "Über" : node.title,
            restorePending: undefined
        }));
        const saved = await ctx.container.resolve(UpdateMenuUseCase).execute({
            menuId: ctx.copy.menuId,
            token: restored.value!.token,
            tree
        });

        expect(saved.isOk()).toBe(true);
        expect(saved.value!.menu.tree[1]).toMatchObject({
            id: "node-bbbbbb",
            excludedFromSync: true,
            restorePending: true
        });
    });

    it("never takes restorePending from a client on a live node", async () => {
        const ctx = await setup();
        const tree = await latestTree(ctx, ctx.copy.menuId);

        const refused = await ctx.container.resolve(UpdateMenuUseCase).execute({
            menuId: ctx.copy.menuId,
            token: await tokenOf(ctx.container, ctx.copy.menuId),
            tree: tree.map(node => ({ ...node, restorePending: true }))
        });
        expect(refused.isFail()).toBe(true);
        expect(refused.error!.code).toBe("NavigationMenus/Menu/ValidationError");
        expect(JSON.stringify(refused.error)).toContain("nodes.node-aaaaaa");

        const saved = await ctx.container.resolve(UpdateMenuUseCase).execute({
            menuId: ctx.copy.menuId,
            token: await tokenOf(ctx.container, ctx.copy.menuId),
            tree: tree.map(node => ({ ...node, excludedFromSync: true, restorePending: true }))
        });
        expect(saved.isOk()).toBe(true);
        for (const node of saved.value!.menu.tree) {
            expect(node.excludedFromSync).toBeUndefined();
            expect(node.restorePending).toBeUndefined();
        }
    });

    it("restores a node despite a trigger failure", async () => {
        const ctx = await setup();
        await removeHome(ctx);
        ctx.tasks.nextFailure = new Error("No task.");

        const restored = await ctx.container.resolve(RestoreMenuNodesUseCase).execute({
            menuId: ctx.copy.menuId,
            nodeIds: ["node-bbbbbb"],
            token: await tokenOf(ctx.container, ctx.copy.menuId)
        });

        expect(restored.isOk()).toBe(true);
    });

    it("refuses to restore a node that is not a tombstone", async () => {
        const ctx = await setup();

        const restored = await ctx.container.resolve(RestoreMenuNodesUseCase).execute({
            menuId: ctx.copy.menuId,
            nodeIds: ["node-aaaaaa"],
            token: await tokenOf(ctx.container, ctx.copy.menuId)
        });

        expect(restored.isFail()).toBe(true);
        expect(restored.error!.code).toBe("NavigationMenus/Menu/ValidationError");
        expect(JSON.stringify(restored.error)).toContain("nodes.node-aaaaaa");
    });

    it("refuses more node ids than a menu can hold", async () => {
        const ctx = await setup();

        const restored = await ctx.container.resolve(RestoreMenuNodesUseCase).execute({
            menuId: ctx.copy.menuId,
            nodeIds: Array.from({ length: MAX_TOTAL_NODES + 1 }, (_, index) => `node-${index}xx`),
            token: await tokenOf(ctx.container, ctx.copy.menuId)
        });

        expect(restored.isFail()).toBe(true);
        expect(restored.error!.code).toBe("NavigationMenus/Menu/ValidationError");
        const error = restored.error as NavigationMenuValidationError;
        expect(error.data.issues.map(issue => issue.path)).toEqual(["nodeIds"]);
    });

    it("refuses to restore into a root", async () => {
        const ctx = await setup();

        const restored = await ctx.container.resolve(RestoreMenuNodesUseCase).execute({
            menuId: ctx.root.menuId,
            nodeIds: ["node-bbbbbb"],
            token: await tokenOf(ctx.container, ctx.root.menuId)
        });

        expect(restored.error!.code).toBe("NavigationMenus/Menu/NotACopy");
    });
});
