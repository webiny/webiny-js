import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { Result } from "@webiny/feature/api";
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
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { ListLatestMenusRepository } from "~/api/features/ListLatestMenus/abstractions.js";
import { ListPublishedMenusRepository } from "~/api/features/ListPublishedMenus/abstractions.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { CreateMenuCopyUseCase } from "~/api/features/CreateMenuCopy/abstractions.js";
import { UpdateMenuUseCase } from "~/api/features/UpdateMenu/abstractions/index.js";
import { PublishMenuUseCase } from "~/api/features/PublishMenu/abstractions/index.js";
import { UnpublishMenuRepository } from "~/api/features/UnpublishMenu/abstractions/index.js";
import { UnpublishMenuUseCase } from "~/api/features/UnpublishMenu/abstractions/index.js";
import { WriteMenuBySystemUseCase } from "~/api/features/WriteMenuBySystem/abstractions.js";
import { GetMenuUseCase } from "~/api/features/GetMenu/abstractions/index.js";
import { ChangeMenuSyncModeUseCase } from "~/api/features/ChangeMenuSyncMode/abstractions.js";
import { StoredMenuReader } from "~/api/domain/StoredMenuReader.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSettingsStorageInput } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSyncMode } from "~/api/domain/NavigationMenuSettingsRecord.js";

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

interface UnpublishFailures {
    enabled: boolean;
}

const unpublishFailures: UnpublishFailures = { enabled: false };

class FailingUnpublishMenuRepository implements UnpublishMenuRepository.Interface {
    constructor(private readonly decoratee: UnpublishMenuRepository.Interface) {}

    async execute(input: UnpublishMenuRepository.Input) {
        if (unpublishFailures.enabled) {
            return Result.fail(NavigationMenuPersistenceError.from(new Error("Unpublish failed.")));
        }
        return this.decoratee.execute(input);
    }
}

const FailingUnpublishMenuRepositoryDecorator = UnpublishMenuRepository.createDecorator({
    decorator: FailingUnpublishMenuRepository,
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
            c.registerDecorator(LaggingMenuSettingsRecordsDecorator);
            c.registerDecorator(FailingUnpublishMenuRepositoryDecorator);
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
        groupId: root.menuId,
        trigger: container.resolve(TriggerGroupBuild),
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

const build = async (ctx: Context) => {
    const triggered = await ctx.trigger.execute({ groupKeys: [ctx.groupId] });
    expect(triggered.isOk()).toBe(true);
    const input = ctx.tasks.triggered[ctx.tasks.triggered.length - 1].input as BuildGroupTaskInput;
    return runBuildTask(ctx.container, { input });
};

const latestOf = async (ctx: Context, menuId: string): Promise<NavigationMenu> => {
    const stored = await ctx.latestMenus.execute([menuId]);
    return StoredMenuReader.toMenus(stored.value!).value![0];
};

const publishedOf = async (ctx: Context, menuId: string): Promise<NavigationMenu | null> => {
    const stored = await ctx.publishedMenus.execute([menuId]);
    return StoredMenuReader.toMenus(stored.value!).value![0] ?? null;
};

const changeMode = (ctx: Context, menuId: string, syncMode: string) => {
    const mode = syncMode as NavigationMenuSyncMode;
    return ctx.container.resolve(ChangeMenuSyncModeUseCase).execute({ menuId, syncMode: mode });
};

const modeOf = async (ctx: Context, menuId: string) =>
    (await ctx.records.get(menuId)).value!.syncMode;

/** A `publish` copy, built once so its first revision is published. */
const publishedCopy = async (ctx: Context): Promise<NavigationMenu> => {
    const copy = await createClone(ctx, "publish");
    await build(ctx);
    expect(await publishedOf(ctx, copy.menuId)).not.toBeNull();
    return copy;
};

const unpublish = async (ctx: Context, menuId: string) =>
    ctx.container
        .resolve(UnpublishMenuUseCase)
        .execute({ menuId, token: await tokenOf(ctx.container, menuId) });

const saveTitle = async (ctx: Context, menuId: string, title: string) => {
    const saved = await ctx.container.resolve(UpdateMenuUseCase).execute({
        menuId,
        token: await tokenOf(ctx.container, menuId),
        tree: [{ ...rootTree[0], title }]
    });
    expect(saved.isOk()).toBe(true);
    return saved.value!.menu;
};

describe("ChangeMenuSyncModeUseCase", () => {
    beforeEach(() => {
        resetBuildNodeTypeCalls();
        testPageTranslations["page-1"] = { de: "page-1-de" };
        listLag.stale = [];
        unpublishFailures.enabled = false;
        validatorHook.beforeNext = null;
    });

    it("switches `draft` to `publish`, sets `adoptRequestedAt`, triggers a build that publishes the latest", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "draft");
        const before = ctx.tasks.triggered.length;

        const result = await changeMode(ctx, copy.menuId, "publish");

        expect(result.isOk()).toBe(true);
        expect(result.value!.syncMode).toBe("publish");
        expect(result.value!.adoptRequestedAt).toBeTruthy();
        expect((await ctx.records.get(copy.menuId)).value!.adoptRequestedAt).toBe(
            result.value!.adoptRequestedAt
        );
        expect(ctx.tasks.triggered.length).toBe(before + 1);

        const input = ctx.tasks.triggered[before].input as BuildGroupTaskInput;
        await runBuildTask(ctx.container, { input });
        const published = await publishedOf(ctx, copy.menuId);
        expect(published).not.toBeNull();
        expect(published!.id).toBe((await latestOf(ctx, copy.menuId)).id);
    });

    it("switches back to `draft` without a trigger", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "publish");
        const before = ctx.tasks.triggered.length;

        const result = await changeMode(ctx, copy.menuId, "draft");

        expect(result.isOk()).toBe(true);
        expect(await modeOf(ctx, copy.menuId)).toBe("draft");
        expect(ctx.tasks.triggered.length).toBe(before);
    });

    it("writes and triggers nothing when the mode is unchanged", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "publish");
        const before = ctx.tasks.triggered.length;
        const adoptRequestedAt = (await ctx.records.get(copy.menuId)).value!.adoptRequestedAt;

        const result = await changeMode(ctx, copy.menuId, "publish");

        expect(result.isOk()).toBe(true);
        expect(ctx.tasks.triggered.length).toBe(before);
        expect((await ctx.records.get(copy.menuId)).value!.adoptRequestedAt).toBe(adoptRequestedAt);
    });

    it("switches to `manual` as a record write only", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "publish");
        const before = ctx.tasks.triggered.length;

        const result = await changeMode(ctx, copy.menuId, "manual");

        expect(result.isOk()).toBe(true);
        expect(await modeOf(ctx, copy.menuId)).toBe("manual");
        expect(ctx.tasks.triggered.length).toBe(before);
    });

    it("rejects a root menu as not a copy", async () => {
        const ctx = await setup();

        const result = await changeMode(ctx, ctx.root.menuId, "draft");

        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotACopy");
    });

    it("rejects an unknown menu and an unknown mode", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "draft");

        const unknown = await changeMode(ctx, "nope", "draft");
        expect(unknown.error!.code).toBe("NavigationMenus/Menu/NotFound");

        const invalid = await changeMode(ctx, copy.menuId, "sometimes");
        expect(invalid.error!.code).toBe("NavigationMenus/Menu/ValidationError");
    });

    it("succeeds and logs when the build trigger fails", async () => {
        const ctx = await setup();
        const copy = await createClone(ctx, "draft");
        ctx.tasks.nextFailure = new Error("No task.");

        const result = await changeMode(ctx, copy.menuId, "publishWhenTranslated");

        expect(result.isOk()).toBe(true);
        expect(await modeOf(ctx, copy.menuId)).toBe("publishWhenTranslated");
    });

    it("returns `syncModeChanged: draft` for an unpublished `publish` copy and the next build does not republish it", async () => {
        const ctx = await setup();
        const copy = await publishedCopy(ctx);

        const result = await unpublish(ctx, copy.menuId);

        expect(result.isOk()).toBe(true);
        expect(result.value!.syncModeChanged).toBe("draft");
        expect(await modeOf(ctx, copy.menuId)).toBe("draft");
        expect(await publishedOf(ctx, copy.menuId)).toBeNull();

        await build(ctx);
        expect(await publishedOf(ctx, copy.menuId)).toBeNull();
    });

    it("does not republish an unpublished copy when the group list still shows `publish`", async () => {
        const ctx = await setup();
        const copy = await publishedCopy(ctx);
        const listed = (await ctx.records.get(copy.menuId)).value!;

        await unpublish(ctx, copy.menuId);
        listLag.stale = [listed];
        await build(ctx);

        expect(await publishedOf(ctx, copy.menuId)).toBeNull();
    });

    it("leaves the mode `draft` when the unpublish itself fails", async () => {
        const ctx = await setup();
        const copy = await publishedCopy(ctx);
        unpublishFailures.enabled = true;

        const result = await unpublish(ctx, copy.menuId);

        expect(result.isFail()).toBe(true);
        expect(await modeOf(ctx, copy.menuId)).toBe("draft");
        expect(await publishedOf(ctx, copy.menuId)).not.toBeNull();
    });

    it("returns no `syncModeChanged` for an unpublished `draft` copy", async () => {
        const ctx = await setup();
        const copy = await publishedCopy(ctx);
        await changeMode(ctx, copy.menuId, "draft");

        const result = await unpublish(ctx, copy.menuId);

        expect(result.isOk()).toBe(true);
        expect(result.value!.syncModeChanged).toBeUndefined();
    });

    it("returns no `syncModeChanged` for an unpublished root", async () => {
        const ctx = await setup();

        const result = await unpublish(ctx, ctx.root.menuId);

        expect(result.isOk()).toBe(true);
        expect(result.value!.syncModeChanged).toBeUndefined();
    });

    it("switches a `publish` copy to `draft` on a rollback publish", async () => {
        const ctx = await setup();
        const copy = await publishedCopy(ctx);
        const first = (await publishedOf(ctx, copy.menuId))!;
        const second = await saveTitle(ctx, copy.menuId, "Second");
        const publishSecond = await ctx.container.resolve(PublishMenuUseCase).execute({
            revisionId: second.id,
            token: await tokenOf(ctx.container, copy.menuId)
        });
        expect(publishSecond.isOk()).toBe(true);
        expect(publishSecond.value!.syncModeChanged).toBeUndefined();
        expect(await modeOf(ctx, copy.menuId)).toBe("publish");
        await saveTitle(ctx, copy.menuId, "Third");

        const rollback = await ctx.container.resolve(PublishMenuUseCase).execute({
            revisionId: first.id,
            token: await tokenOf(ctx.container, copy.menuId)
        });

        expect(rollback.isOk()).toBe(true);
        expect(rollback.value!.syncModeChanged).toBe("draft");
        expect(await modeOf(ctx, copy.menuId)).toBe("draft");
        expect((await publishedOf(ctx, copy.menuId))!.id).toBe(first.id);

        await build(ctx);
        expect((await publishedOf(ctx, copy.menuId))!.id).toBe(first.id);
    });

    it("refuses a rollback when a sync wrote the newer draft after the token check", async () => {
        const ctx = await setup();
        const { menuId } = await publishedCopy(ctx);
        const first = (await publishedOf(ctx, menuId))!;
        const second = await saveTitle(ctx, menuId, "Second");
        const publishSecond = await ctx.container
            .resolve(PublishMenuUseCase)
            .execute({ revisionId: second.id, token: await tokenOf(ctx.container, menuId) });
        expect(publishSecond.isOk()).toBe(true);
        const draft = await saveTitle(ctx, menuId, "Third");
        const token = await tokenOf(ctx.container, menuId);
        // Its writes leave the read cache of the container under test alone.
        const other = await useHandler({ register: registerNodeTypes }).handle();
        validatorHook.beforeNext = async () => {
            const synced = await other.container.resolve(WriteMenuBySystemUseCase).execute({
                menuId,
                systemStamp: "stamp-1",
                content: {
                    tree: [{ ...draft.tree[0], title: "Synced" }],
                    base: { revisionId: draft.id, savedOn: draft.savedOn }
                }
            });
            expect(synced.isOk()).toBe(true);
        };

        const rollback = await ctx.container
            .resolve(PublishMenuUseCase)
            .execute({ revisionId: first.id, token });

        const stored = await other.container.resolve(GetMenuUseCase).execute({ menuId });
        expect(stored.value!.menu.tree.map(node => node.title)).toEqual(["Synced"]);
        expect(stored.value!.publishedRevisionId).toBe(second.id);
        expect(rollback.error).toMatchObject({
            code: "NavigationMenus/Menu/Stale",
            data: { cause: "sync" }
        });
        expect(await modeOf(ctx, menuId)).toBe("publish");
    });
});
