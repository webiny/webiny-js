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
import { resetBuildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { testPageTranslations } from "~tests/helpers/buildNodeTypes.js";
import { publishLatest } from "~tests/helpers/menus.js";
import { tokenOf } from "~tests/helpers/menus.js";
import { runDuplicateGroupTask } from "~tests/helpers/runDuplicateGroupTask.js";
import { runBuildTask } from "~/testing/index.js";
import { NoopTaskService } from "~/testing/index.js";
import type { BuildGroupTaskInput } from "~/api/features/BuildGroupTask/types.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { CreateMenuRepository } from "~/api/features/CreateMenu/abstractions/index.js";
import { CreateMenuCopyUseCase } from "~/api/features/CreateMenuCopy/abstractions.js";
import { DuplicateMenuGroupUseCase } from "~/api/features/DuplicateMenuGroup/abstractions.js";
import { UpdateMenuUseCase } from "~/api/features/UpdateMenu/abstractions/index.js";
import { PublishMenuUseCase } from "~/api/features/PublishMenu/abstractions/index.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { GroupRequestRepository } from "~/api/features/GroupRequests/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { ListLatestMenusRepository } from "~/api/features/ListLatestMenus/abstractions.js";
import { ListPublishedMenusRepository } from "~/api/features/ListPublishedMenus/abstractions.js";
import { StoredMenuReader } from "~/api/domain/StoredMenuReader.js";
import { FlatNodes } from "~/api/domain/FlatNodes.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NAVIGATION_MENUS_BUILD_TASK } from "~/api/domain/constants.js";
import { DuplicateMenuId } from "~/api/domain/DuplicateMenuId.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuSyncMode } from "~/api/domain/NavigationMenuSettingsRecord.js";

interface CreateCalls {
    /** Ids passed to `CreateMenuRepository`, failed attempts included. */
    ids: string[];
    /** Ids whose next create fails once. */
    failOnce: Set<string>;
}

const createCalls: CreateCalls = { ids: [], failOnce: new Set() };

class RecordingCreateMenuRepository implements CreateMenuRepository.Interface {
    constructor(private readonly decoratee: CreateMenuRepository.Interface) {}

    async execute(input: CreateMenuRepository.Input) {
        const id = input.id ?? "";
        createCalls.ids.push(id);
        if (createCalls.failOnce.has(id)) {
            createCalls.failOnce.delete(id);
            return Result.fail(NavigationMenuPersistenceError.from(new Error("Create failed.")));
        }
        return this.decoratee.execute(input);
    }
}

const RecordingCreateMenuRepositoryDecorator = CreateMenuRepository.createDecorator({
    decorator: RecordingCreateMenuRepository,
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
        register: (c: Container) => {
            c.register(TestLinkNodeType);
            c.register(TestPageNodeType);
            c.registerDecorator(RecordingCreateMenuRepositoryDecorator);
        }
    }).handle();
    const root = (
        await container
            .resolve(CreateMenuUseCase)
            .execute({ title: "Main", slug: "main", language: "en", tree: rootTree })
    ).value!.menu;
    await publishLatest(container, root.menuId);
    return {
        container,
        root,
        groups: container.resolve(MenuGroupRepository),
        records: container.resolve(MenuSettingsRecordRepository),
        latestMenus: container.resolve(ListLatestMenusRepository),
        publishedMenus: container.resolve(ListPublishedMenusRepository),
        requests: container.resolve(GroupRequestRepository),
        trigger: container.resolve(TriggerGroupBuild),
        tasks: container.resolve(TaskService) as unknown as NoopTaskService
    };
};

type Context = Awaited<ReturnType<typeof setup>>;

const createClone = async (
    ctx: Context,
    language: string,
    syncMode: NavigationMenuSyncMode
): Promise<NavigationMenu> => {
    const result = await ctx.container
        .resolve(CreateMenuCopyUseCase)
        .execute({ menuId: ctx.root.menuId, language, syncMode });
    expect(result.isOk()).toBe(true);
    return result.value!.menu;
};

const build = async (ctx: Context, groupKey: string) => {
    const triggered = await ctx.trigger.execute({ groupKeys: [groupKey] });
    expect(triggered.isOk()).toBe(true);
    const input = ctx.tasks.triggered[ctx.tasks.triggered.length - 1].input as BuildGroupTaskInput;
    return runBuildTask(ctx.container, { input });
};

const latestOf = async (ctx: Context, menuId: string): Promise<NavigationMenu | null> => {
    const stored = await ctx.latestMenus.execute([menuId]);
    return StoredMenuReader.toMenus(stored.value!).value![0] ?? null;
};

const publishedOf = async (ctx: Context, menuId: string): Promise<NavigationMenu | null> => {
    const stored = await ctx.publishedMenus.execute([menuId]);
    return StoredMenuReader.toMenus(stored.value!).value![0] ?? null;
};

/** The copy's editor removes "Home", which leaves a tombstone. */
const removeHome = async (ctx: Context, menuId: string) => {
    const latest = (await latestOf(ctx, menuId))!;
    const saved = await ctx.container.resolve(UpdateMenuUseCase).execute({
        menuId,
        token: await tokenOf(ctx.container, menuId),
        tree: latest.tree.filter(node => node.id !== "node-bbbbbb")
    });
    expect(saved.isOk()).toBe(true);
};

const duplicate = async (ctx: Context): Promise<string> => {
    const result = await ctx.container.resolve(DuplicateMenuGroupUseCase).execute({
        menuId: ctx.root.menuId,
        slug: "main-two",
        title: "Main two"
    });
    expect(result.isOk()).toBe(true);
    return result.value!.groupId;
};

const publishMenu = async (ctx: Context, menuId: string) => {
    const latest = (await latestOf(ctx, menuId))!;
    const published = await ctx.container.resolve(PublishMenuUseCase).execute({
        revisionId: latest.id,
        token: await tokenOf(ctx.container, menuId)
    });
    expect(published.isOk()).toBe(true);
};

describe("DuplicateGroupTask", () => {
    beforeEach(() => {
        resetBuildNodeTypeCalls();
        testPageTranslations["page-1"] = { de: "page-1-de", fr: "page-1-fr" };
        createCalls.ids = [];
        createCalls.failOnce = new Set();
    });

    it("creates the copies unpublished, points their records at the new root, clears `duplicating` and triggers the new group", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "de", "publish");
        await build(ctx, ctx.root.menuId);
        expect(await publishedOf(ctx, copy.menuId)).not.toBeNull();
        await removeHome(ctx, copy.menuId);
        const oldCopy = (await latestOf(ctx, copy.menuId))!;
        expect(oldCopy.tree.find(node => node.id === "node-bbbbbb")?.excludedFromSync).toBe(true);

        const groupId = await duplicate(ctx);
        const responses = await runDuplicateGroupTask(ctx.container, { input: { groupId } });

        expect(responses.map(response => response.status)).toEqual([TaskResultStatus.DONE]);
        const newCopyId = DuplicateMenuId.from(copy.menuId, groupId).toString();
        const newCopy = (await latestOf(ctx, newCopyId))!;
        expect(newCopy).not.toBeNull();
        expect(newCopy.status).toBe("draft");
        expect(newCopy.language).toBe("de");
        expect(newCopy.title).toBe(oldCopy.title);
        expect(newCopy.tree).toEqual(oldCopy.tree);
        expect(await publishedOf(ctx, newCopyId)).toBeNull();

        const record = (await ctx.records.get(newCopyId)).value!;
        expect(record).toEqual({
            menuId: newCopyId,
            groupId,
            source: groupId,
            syncMode: "publish"
        });

        const group = (await ctx.groups.get(groupId)).value!;
        expect(group.duplicating).toBe(false);

        const request = (await ctx.requests.get(groupId)).value!;
        expect(Object.keys(request.touchedMenuIds)).toEqual([newCopyId]);
        const last = ctx.tasks.triggered[ctx.tasks.triggered.length - 1];
        expect(last.definition).toBe(NAVIGATION_MENUS_BUILD_TASK);
        const lastInput = last.input as BuildGroupTaskInput;
        expect(lastInput.groupKey).toBe(groupId);
    });

    it("continues after a failed copy and creates only the missing one on the next run", async () => {
        const ctx = await setup();
        const de = await createClone(ctx, "de", "publish");
        const fr = await createClone(ctx, "fr", "manual");
        const groupId = await duplicate(ctx);
        const deId = DuplicateMenuId.from(de.menuId, groupId).toString();
        const frId = DuplicateMenuId.from(fr.menuId, groupId).toString();
        createCalls.ids = [];
        createCalls.failOnce = new Set([frId]);

        const responses = await runDuplicateGroupTask(ctx.container, { input: { groupId } });

        expect(responses.map(response => response.status)).toEqual([
            TaskResultStatus.CONTINUE,
            TaskResultStatus.DONE
        ]);
        expect(createCalls.ids.filter(id => id === deId)).toHaveLength(1);
        expect(createCalls.ids.filter(id => id === frId)).toHaveLength(2);
        expect(await latestOf(ctx, deId)).not.toBeNull();
        expect((await latestOf(ctx, frId))!.language).toBe("fr");
        expect((await ctx.records.get(frId)).value!.syncMode).toBe("manual");
        expect((await ctx.groups.get(groupId)).value!.duplicating).toBe(false);
    });

    it("writes the missing record of a copy whose menu already exists", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "de", "draft");
        const groupId = await duplicate(ctx);
        const newCopyId = DuplicateMenuId.from(copy.menuId, groupId).toString();
        const oldCopy = (await latestOf(ctx, copy.menuId))!;
        const created = await ctx.container.resolve(CreateMenuRepository).execute({
            id: newCopyId,
            title: oldCopy.title,
            language: oldCopy.language,
            nodes: FlatNodes.flatten(oldCopy.tree)
        });
        expect(created.isOk()).toBe(true);
        createCalls.ids = [];

        const responses = await runDuplicateGroupTask(ctx.container, { input: { groupId } });

        expect(responses.map(response => response.status)).toEqual([TaskResultStatus.DONE]);
        expect(createCalls.ids).toEqual([]);
        const record = (await ctx.records.get(newCopyId)).value!;
        expect(record.groupId).toBe(groupId);
        expect(record.source).toBe(groupId);
        expect(record.syncMode).toBe("draft");
    });

    it("ends without writing when the new group is gone", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "de", "publish");
        const groupId = await duplicate(ctx);
        expect((await ctx.groups.delete(groupId)).isOk()).toBe(true);
        const triggeredBefore = ctx.tasks.triggered.length;
        createCalls.ids = [];

        const responses = await runDuplicateGroupTask(ctx.container, { input: { groupId } });

        expect(responses.map(response => response.status)).toEqual([TaskResultStatus.DONE]);
        expect(createCalls.ids).toEqual([]);
        const newCopyId = DuplicateMenuId.from(copy.menuId, groupId).toString();
        expect(await latestOf(ctx, newCopyId)).toBeNull();
        expect((await ctx.records.get(newCopyId)).value).toBeNull();
        expect(ctx.tasks.triggered.length).toBe(triggeredBefore);
    });

    it("publishes no copy when the unchanged new root is published", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "de", "publish");
        await build(ctx, ctx.root.menuId);
        await removeHome(ctx, copy.menuId);
        const groupId = await duplicate(ctx);
        await runDuplicateGroupTask(ctx.container, { input: { groupId } });
        const newCopyId = DuplicateMenuId.from(copy.menuId, groupId).toString();
        const before = (await latestOf(ctx, newCopyId))!;

        await publishMenu(ctx, groupId);
        await build(ctx, groupId);

        expect(await publishedOf(ctx, groupId)).not.toBeNull();
        expect(await publishedOf(ctx, newCopyId)).toBeNull();
        expect((await latestOf(ctx, newCopyId))!.id).toBe(before.id);
    });

    it("syncs and publishes a `publish` copy after the new root changes and is published", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "de", "publish");
        await build(ctx, ctx.root.menuId);
        await removeHome(ctx, copy.menuId);
        const groupId = await duplicate(ctx);
        await runDuplicateGroupTask(ctx.container, { input: { groupId } });
        const newCopyId = DuplicateMenuId.from(copy.menuId, groupId).toString();

        const newRoot = (await latestOf(ctx, groupId))!;
        const saved = await ctx.container.resolve(UpdateMenuUseCase).execute({
            menuId: groupId,
            token: await tokenOf(ctx.container, groupId),
            tree: [
                ...newRoot.tree,
                {
                    id: "node-cccccc",
                    type: "testLink",
                    title: "Contact",
                    data: { url: "/contact", ref: "contact" },
                    extensions: {},
                    children: []
                }
            ]
        });
        expect(saved.isOk()).toBe(true);
        await publishMenu(ctx, groupId);
        await build(ctx, groupId);

        const latest = (await latestOf(ctx, newCopyId))!;
        const ids = latest.tree.map(node => node.id);
        expect(ids).toContain("node-cccccc");
        const home = latest.tree.find(node => node.id === "node-bbbbbb");
        expect(home?.excludedFromSync).toBe(true);
        const published = await publishedOf(ctx, newCopyId);
        expect(published).not.toBeNull();
        expect(published!.id).toBe(latest.id);
    });
});
