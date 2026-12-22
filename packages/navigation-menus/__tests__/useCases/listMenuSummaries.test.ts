import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { Result } from "@webiny/feature/api";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { ListEntriesRepository } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { GetLatestEntriesByIdsRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestEntriesByIds/index.js";
import { GetPublishedEntriesByIdsRepository } from "@webiny/api-headless-cms/features/contentEntry/GetPublishedEntriesByIds/index.js";
import type { CmsEntryListParams } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestListNodeType } from "~tests/helpers/buildNodeTypes.js";
import { resetBuildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { publishLatest } from "~tests/helpers/menus.js";
import { tokenOf } from "~tests/helpers/menus.js";
import { runBuildTask } from "~/testing/index.js";
import { NoopTaskService } from "~/testing/index.js";
import { FakeBuildTaskStatus } from "~/testing/index.js";
import { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";
import type { BuildGroupTaskInput } from "~/api/features/BuildGroupTask/types.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { GroupOwnerRepository } from "~/api/features/GroupOwners/abstractions.js";
import { ListLatestMenusRepository } from "~/api/features/ListLatestMenus/abstractions.js";
import { ListMenusRepository } from "~/api/features/ListMenus/abstractions/index.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { CreateMenuCopyUseCase } from "~/api/features/CreateMenuCopy/abstractions.js";
import { UpdateMenuUseCase } from "~/api/features/UpdateMenu/abstractions/index.js";
import { DuplicateMenuGroupUseCase } from "~/api/features/DuplicateMenuGroup/abstractions.js";
import { ListMenuSummariesUseCase } from "~/api/features/ListMenuSummaries/abstractions.js";
import type { NavigationMenuSummary } from "~/api/features/ListMenuSummaries/abstractions.js";
import { StoredMenuReader } from "~/api/domain/StoredMenuReader.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuSyncMode } from "~/api/domain/NavigationMenuSettingsRecord.js";

interface ListControl {
    /** While set, the list repository is called with at most this limit. */
    limitCap: number | null;
    /** Menu ids the list leaves out, as an index that lags behind. */
    hidden: Set<string>;
}

const listControl: ListControl = { limitCap: null, hidden: new Set() };

class ControlledListMenus implements ListMenusRepository.Interface {
    constructor(private readonly decoratee: ListMenusRepository.Interface) {}

    async execute(input: ListMenusRepository.Input) {
        const limit =
            listControl.limitCap === null
                ? input.limit
                : Math.min(input.limit, listControl.limitCap);
        const result = await this.decoratee.execute({ ...input, limit });
        if (result.isFail()) {
            return result;
        }
        return Result.ok({
            items: result.value.items.filter(item => !listControl.hidden.has(item.menu.menuId)),
            meta: result.value.meta
        });
    }
}

const ControlledListMenusDecorator = ListMenusRepository.createDecorator({
    decorator: ControlledListMenus,
    dependencies: []
});

interface StorageCalls {
    recording: boolean;
    /** Model id of every recorded storage call. */
    calls: string[];
}

const storageCalls: StorageCalls = { recording: false, calls: [] };

class RecordingListEntries implements ListEntriesRepository.Interface {
    constructor(private readonly decoratee: ListEntriesRepository.Interface) {}

    execute<T extends CmsEntryValues>(model: CmsModel, params: CmsEntryListParams) {
        if (storageCalls.recording) {
            storageCalls.calls.push(`list:${model.modelId}`);
        }
        return this.decoratee.execute<T>(model, params);
    }
}

const RecordingListEntriesDecorator = ListEntriesRepository.createDecorator({
    decorator: RecordingListEntries,
    dependencies: []
});

class RecordingGetLatestEntriesByIds implements GetLatestEntriesByIdsRepository.Interface {
    constructor(private readonly decoratee: GetLatestEntriesByIdsRepository.Interface) {}

    execute<T extends CmsEntryValues>(model: CmsModel, ids: string[]) {
        if (storageCalls.recording) {
            storageCalls.calls.push(`get:${model.modelId}`);
        }
        return this.decoratee.execute<T>(model, ids);
    }
}

const RecordingGetLatestEntriesByIdsDecorator = GetLatestEntriesByIdsRepository.createDecorator({
    decorator: RecordingGetLatestEntriesByIds,
    dependencies: []
});

class RecordingGetPublishedEntriesByIds implements GetPublishedEntriesByIdsRepository.Interface {
    constructor(private readonly decoratee: GetPublishedEntriesByIdsRepository.Interface) {}

    execute<T extends CmsEntryValues>(model: CmsModel, ids: string[]) {
        if (storageCalls.recording) {
            storageCalls.calls.push(`get:${model.modelId}`);
        }
        return this.decoratee.execute<T>(model, ids);
    }
}

const RecordingGetPublishedEntriesByIdsDecorator =
    GetPublishedEntriesByIdsRepository.createDecorator({
        decorator: RecordingGetPublishedEntriesByIds,
        dependencies: []
    });

const link = (id: string, title: string, url: string): NavigationMenuNode => ({
    id,
    type: "testLink",
    title,
    data: { url, ref: id },
    extensions: {},
    children: []
});

const failingList: NavigationMenuNode = {
    id: "node-list01",
    type: "testList",
    title: "Products",
    data: { error: { code: "fieldRemoved", field: "region", message: "Field removed." } },
    extensions: {},
    children: [],
    expandPlacement: "children"
};

const rootTree: NavigationMenuNode[] = [
    link("node-aaaaaa", "Home", "/home"),
    link("node-bbbbbb", "About", "/about"),
    failingList
];

const setup = async (tree: NavigationMenuNode[] = rootTree) => {
    const { container } = await useHandler({
        register: c => {
            c.register(TestLinkNodeType);
            c.register(TestListNodeType);
            c.registerDecorator(ControlledListMenusDecorator);
            c.registerDecorator(RecordingListEntriesDecorator);
            c.registerDecorator(RecordingGetLatestEntriesByIdsDecorator);
            c.registerDecorator(RecordingGetPublishedEntriesByIdsDecorator);
        }
    }).handle();
    const root = (
        await container
            .resolve(CreateMenuUseCase)
            .execute({ title: "Main", slug: "main", language: "en", tree })
    ).value!.menu;
    await publishLatest(container, root.menuId);
    return {
        container,
        root,
        groupId: root.menuId,
        owners: container.resolve(GroupOwnerRepository),
        latestMenus: container.resolve(ListLatestMenusRepository),
        trigger: container.resolve(TriggerGroupBuild),
        tasks: container.resolve(TaskService) as unknown as NoopTaskService,
        taskStatus: container.resolve(BuildTaskStatus) as unknown as FakeBuildTaskStatus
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

const latestOf = async (ctx: Context, menuId: string): Promise<NavigationMenu> => {
    const stored = await ctx.latestMenus.execute([menuId]);
    return StoredMenuReader.toMenus(stored.value!).value![0];
};

const saveTree = async (ctx: Context, menuId: string, tree: NavigationMenuNode[]) => {
    const saved = await ctx.container.resolve(UpdateMenuUseCase).execute({
        menuId,
        token: await tokenOf(ctx.container, menuId),
        tree
    });
    expect(saved.isOk()).toBe(true);
};

/** Every node flagged as translated except the given one, which needs translation. */
const flagged = (tree: NavigationMenuNode[], needsTranslationId: string): NavigationMenuNode[] =>
    tree.map(node => ({
        ...node,
        needsTranslation: node.id === needsTranslationId,
        missingTranslation: false,
        children: flagged(node.children, needsTranslationId)
    }));

const build = async (ctx: Context, groupKey: string = ctx.groupId) => {
    const triggered = await ctx.trigger.execute({ groupKeys: [groupKey] });
    expect(triggered.isOk()).toBe(true);
    const input = ctx.tasks.triggered[ctx.tasks.triggered.length - 1].input as BuildGroupTaskInput;
    return runBuildTask(ctx.container, { input });
};

const summaries = async (ctx: Context) => {
    const result = await ctx.container.resolve(ListMenuSummariesUseCase).execute();
    expect(result.isOk()).toBe(true);
    return result.value!;
};

const rowOf = (items: NavigationMenuSummary[], menuId: string): NavigationMenuSummary => {
    const row = items.find(item => item.menuId === menuId);
    if (!row) {
        throw new Error(`No summary for ${menuId}.`);
    }
    return row;
};

/** Root `en` published and built, then edited; copy `de` (manual) published with one flagged node. */
const setupGroup = async () => {
    const ctx = await setup();
    const copy = await createClone(ctx, "de", "manual");
    const copyTree = (await latestOf(ctx, copy.menuId)).tree;
    await saveTree(ctx, copy.menuId, flagged(copyTree, "node-bbbbbb"));
    await publishLatest(ctx.container, copy.menuId);
    await build(ctx);
    await saveTree(ctx, ctx.root.menuId, [...rootTree, link("node-cccccc", "Contact", "/c")]);
    return { ctx, copy };
};

describe("ListMenuSummariesUseCase", () => {
    beforeEach(() => {
        resetBuildNodeTypeCalls();
        listControl.limitCap = null;
        listControl.hidden = new Set();
        storageCalls.recording = false;
        storageCalls.calls = [];
    });

    it("summarizes a root and its copy", async () => {
        const { ctx, copy } = await setupGroup();

        const { items, truncated } = await summaries(ctx);
        expect(truncated).toBe(false);
        expect(items).toHaveLength(2);

        const root = rowOf(items, ctx.root.menuId);
        expect(root).toMatchObject({
            title: "Main",
            language: "en",
            status: "draft",
            groupId: ctx.groupId,
            slug: "main",
            isRoot: true,
            rootMenuId: ctx.root.menuId,
            copyCount: 1,
            changesPending: true,
            slugConflict: false,
            duplicating: false,
            modifiedBySync: false
        });
        expect(root.publishedRevisionId).toBe(ctx.root.id);
        expect(root.translation).toBeUndefined();
        expect(root.duplicate).toBeUndefined();
        expect(root.issues).toEqual({ broken: 0, urlNotBuilt: 0, unknownType: 0, queryInvalid: 1 });
        expect(root.needsAttention).toBe(true);
        expect(root.build.building).toBe(false);
        expect(root.build.builtAt).toEqual(expect.any(String));
        expect(root.build.error).toBeUndefined();
        expect(root.build).toMatchObject({ failedLanguages: 0, languages: 2 });

        const copyRow = rowOf(items, copy.menuId);
        expect(copyRow).toMatchObject({
            language: "de",
            status: "published",
            groupId: ctx.groupId,
            slug: "main",
            isRoot: false,
            rootMenuId: ctx.root.menuId,
            copyCount: 0,
            changesPending: false,
            syncMode: "manual",
            translation: { nodes: 3, translated: 2, needsTranslation: 1, missingTranslation: 0 }
        });
        expect(copyRow.build.builtAt).toEqual(expect.any(String));
        expect(copyRow.build.building).toBe(false);
    });

    it("reports a build error of a copy on every row of the group and an identifier conflict", async () => {
        const { ctx, copy } = await setupGroup();
        const at = new Date().toISOString();
        await ctx.owners.update(ctx.groupId, {
            buildErrors: { [copy.menuId]: { message: "Build failed.", at } },
            slugConflict: true
        });

        const { items } = await summaries(ctx);
        const root = rowOf(items, ctx.root.menuId);
        const copyRow = rowOf(items, copy.menuId);
        expect(root.build).toMatchObject({ failedLanguages: 1, languages: 2 });
        expect(root.build.error).toBeUndefined();
        expect(copyRow.build).toMatchObject({ failedLanguages: 1, languages: 2 });
        expect(copyRow.build.error).toEqual({ message: "Build failed.", at });
        expect(copyRow.needsAttention).toBe(true);
        expect(root.slugConflict).toBe(true);
        expect(copyRow.slugConflict).toBe(true);
    });

    it("shows a group with a fresh owner heartbeat as building", async () => {
        const { ctx } = await setupGroup();
        await ctx.owners.update(ctx.groupId, {
            ownerToken: "token-1",
            heartbeatAt: new Date().toISOString()
        });

        const { items } = await summaries(ctx);
        expect(rowOf(items, ctx.root.menuId).build.building).toBe(true);
    });

    it("reports a duplicating group with created and total", async () => {
        const ctx = await setup([link("node-aaaaaa", "Home", "/home")]);
        await createClone(ctx, "de", "manual");
        const duplicated = await ctx.container
            .resolve(DuplicateMenuGroupUseCase)
            .execute({ menuId: ctx.root.menuId, slug: "main-two", title: "Main two" });
        expect(duplicated.isOk()).toBe(true);
        const groupId = duplicated.value!.groupId;

        const { items } = await summaries(ctx);
        const row = rowOf(items, groupId);
        expect(row).toMatchObject({
            groupId,
            slug: "main-two",
            isRoot: true,
            duplicating: true,
            duplicate: { created: 1, total: 2, running: false }
        });
        expect(rowOf(items, ctx.root.menuId).duplicating).toBe(false);
        expect(rowOf(items, ctx.root.menuId).duplicate).toBeUndefined();
    });

    it("reports a duplicate as running while its task is active and not once it stopped", async () => {
        const ctx = await setup([link("node-aaaaaa", "Home", "/home")]);
        const duplicated = await ctx.container
            .resolve(DuplicateMenuGroupUseCase)
            .execute({ menuId: ctx.root.menuId, slug: "main-two", title: "Main two" });
        const groupId = duplicated.value!.groupId;

        ctx.taskStatus.active.set("task-1", true);
        expect(rowOf((await summaries(ctx)).items, groupId).duplicate?.running).toBe(true);

        ctx.taskStatus.active.set("task-1", false);
        expect(rowOf((await summaries(ctx)).items, groupId).duplicate?.running).toBe(false);
    });

    it("shows a duplicate as running when the task read fails, and still lists", async () => {
        const ctx = await setup([link("node-aaaaaa", "Home", "/home")]);
        const duplicated = await ctx.container
            .resolve(DuplicateMenuGroupUseCase)
            .execute({ menuId: ctx.root.menuId, slug: "main-two", title: "Main two" });
        ctx.taskStatus.listActiveError = new Error("boom");

        const { items } = await summaries(ctx);
        expect(items).toHaveLength(2);
        expect(rowOf(items, duplicated.value!.groupId).duplicate?.running).toBe(true);
    });

    it("reads no task without a duplicating group and one batched read for several", async () => {
        const ctx = await setup([link("node-aaaaaa", "Home", "/home")]);
        await summaries(ctx);
        expect(ctx.taskStatus.listActiveCalls).toEqual([]);

        const duplicate = ctx.container.resolve(DuplicateMenuGroupUseCase);
        const first = await duplicate.execute({
            menuId: ctx.root.menuId,
            slug: "main-two",
            title: "Main two"
        });
        const second = await duplicate.execute({
            menuId: ctx.root.menuId,
            slug: "main-three",
            title: "Main three"
        });
        ctx.taskStatus.active.set("task-1", true);

        const { items } = await summaries(ctx);
        expect(ctx.taskStatus.listActiveCalls).toHaveLength(1);
        expect(ctx.taskStatus.listActiveCalls[0]).toHaveLength(2);
        expect(rowOf(items, first.value!.groupId).duplicate?.running).toBe(true);
        expect(rowOf(items, second.value!.groupId).duplicate?.running).toBe(false);
    });

    it("floors the duplicate total at the created count when the source group is not listed", async () => {
        const ctx = await setup([link("node-aaaaaa", "Home", "/home")]);
        const copy = await createClone(ctx, "de", "manual");
        const duplicated = await ctx.container
            .resolve(DuplicateMenuGroupUseCase)
            .execute({ menuId: ctx.root.menuId, slug: "main-two", title: "Main two" });
        const groupId = duplicated.value!.groupId;
        listControl.hidden = new Set([ctx.root.menuId, copy.menuId]);

        const { items } = await summaries(ctx);
        expect(items).toHaveLength(1);
        const { duplicate } = rowOf(items, groupId);
        expect(duplicate).toEqual({ created: 1, total: 1, running: false });
    });

    it("marks a copy last written by the sync as modified by sync, and not after an editor save", async () => {
        const ctx = await setup([link("node-aaaaaa", "Home", "/home")]);
        const copy = await createClone(ctx, "de", "draft");
        await build(ctx);
        await saveTree(ctx, ctx.root.menuId, [
            link("node-aaaaaa", "Home", "/home"),
            link("node-cccccc", "Contact", "/contact")
        ]);
        await publishLatest(ctx.container, ctx.root.menuId);
        await build(ctx);

        const synced = await latestOf(ctx, copy.menuId);
        expect(synced.tree).toHaveLength(2);
        expect(rowOf((await summaries(ctx)).items, copy.menuId).modifiedBySync).toBe(true);
        expect(rowOf((await summaries(ctx)).items, ctx.root.menuId).modifiedBySync).toBe(false);

        await saveTree(ctx, copy.menuId, flagged(synced.tree, ""));
        expect(rowOf((await summaries(ctx)).items, copy.menuId).modifiedBySync).toBe(false);
    });

    it("sets truncated when the list has more menus than it returned", async () => {
        const ctx = await setup();
        const create = ctx.container.resolve(CreateMenuUseCase);
        await create.execute({ title: "Footer", slug: "footer" });
        await create.execute({ title: "Mobile", slug: "mobile" });
        listControl.limitCap = 2;

        const { items, truncated } = await summaries(ctx);
        expect(items).toHaveLength(2);
        expect(truncated).toBe(true);
    });

    it("lists a copy whose root is not listed with its root id", async () => {
        const { ctx, copy } = await setupGroup();
        listControl.hidden = new Set([ctx.root.menuId]);

        const { items } = await summaries(ctx);
        expect(items).toHaveLength(1);
        expect(rowOf(items, copy.menuId)).toMatchObject({
            isRoot: false,
            rootMenuId: ctx.root.menuId,
            groupId: ctx.groupId
        });
    });

    it("lists a menu without its group as a standalone row", async () => {
        const ctx = await setup([link("node-aaaaaa", "Home", "/home")]);
        const footer = (
            await ctx.container
                .resolve(CreateMenuUseCase)
                .execute({ title: "Footer", slug: "footer" })
        ).value!.menu;
        const deleted = await ctx.container.resolve(MenuGroupRepository).delete(footer.menuId);
        expect(deleted.isOk()).toBe(true);

        const row = rowOf((await summaries(ctx)).items, footer.menuId);
        expect(row).toMatchObject({
            groupId: "",
            slug: "",
            isRoot: false,
            rootMenuId: null,
            copyCount: 0,
            build: { building: false, failedLanguages: 0, languages: 0 }
        });
        expect(row.build.builtAt).toBeUndefined();
    });

    it("reads storage seven times whatever the number of menus", async () => {
        const { ctx } = await setupGroup();
        const create = ctx.container.resolve(CreateMenuUseCase);
        await create.execute({ title: "Footer", slug: "footer" });
        const expected = [
            "get:navMenu",
            "get:navMenuBuild",
            "get:navMenuGroup",
            "get:navMenuGroupOwner",
            "get:navMenuSettings",
            "get:navMenuSyncState",
            "list:navMenu"
        ];

        const record = async (menus: number) => {
            storageCalls.calls = [];
            storageCalls.recording = true;
            const { items } = await summaries(ctx);
            storageCalls.recording = false;
            expect(items).toHaveLength(menus);
            expect([...storageCalls.calls].sort()).toEqual(expected);
        };

        await record(3);
        await create.execute({ title: "Mobile", slug: "mobile" });
        await create.execute({ title: "Sidebar", slug: "sidebar" });
        await create.execute({ title: "Legal", slug: "legal" });
        await record(6);
    });

    it("lists a root whose settings record is missing as a standalone row", async () => {
        const ctx = await setup([link("node-aaaaaa", "Home", "/home")]);
        const footer = (
            await ctx.container
                .resolve(CreateMenuUseCase)
                .execute({ title: "Footer", slug: "footer" })
        ).value!.menu;
        const deleted = await ctx.container
            .resolve(MenuSettingsRecordRepository)
            .delete(footer.menuId);
        expect(deleted.isOk()).toBe(true);
        expect(
            (await ctx.container.resolve(MenuGroupRepository).get(footer.menuId)).value
        ).not.toBeNull();

        const row = rowOf((await summaries(ctx)).items, footer.menuId);
        expect(row).toMatchObject({
            groupId: "",
            slug: "",
            isRoot: false,
            rootMenuId: null,
            copyCount: 0,
            duplicating: false,
            slugConflict: false,
            build: { building: false, failedLanguages: 0, languages: 0 }
        });
        expect(row.build.builtAt).toBeUndefined();
        expect(row.duplicate).toBeUndefined();
    });
});
