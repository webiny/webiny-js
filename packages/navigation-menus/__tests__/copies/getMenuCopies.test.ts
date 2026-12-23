import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { Result } from "@webiny/feature/api";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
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
import { UpdateMenuUseCase } from "~/api/features/UpdateMenu/abstractions/index.js";
import { SyncMenuCopyUseCase } from "~/api/features/SyncMenuCopy/abstractions.js";
import { DeleteMenuRevisionUseCase } from "~/api/features/DeleteMenuRevision/abstractions/index.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { GetMenuCopiesUseCase } from "~/api/features/GetMenuCopies/abstractions.js";
import { ListLatestMenusRepository } from "~/api/features/ListLatestMenus/abstractions.js";
import type { NavigationMenuSyncMode } from "~/api/domain/NavigationMenuSettingsRecord.js";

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
        type: "testPage",
        title: "Team",
        data: { pageId: "page-2" },
        extensions: {},
        children: []
    }
];

interface LatestHooks {
    hidden: string[];
}

const latestHooks: LatestHooks = { hidden: [] };

class HidingListLatestMenus implements ListLatestMenusRepository.Interface {
    constructor(private readonly decoratee: ListLatestMenusRepository.Interface) {}

    async execute(menuIds: string[]) {
        const result = await this.decoratee.execute(menuIds);
        if (result.isFail()) {
            return result;
        }
        const visible = result.value.filter(menu => !latestHooks.hidden.includes(menu.menuId));
        return Result.ok(visible);
    }
}

const HidingListLatestMenusDecorator = ListLatestMenusRepository.createDecorator({
    decorator: HidingListLatestMenus,
    dependencies: []
});

const setup = async () => {
    const { container } = await useHandler({
        register: c => {
            c.register(TestLinkNodeType);
            c.register(TestPageNodeType);
            c.registerDecorator(HidingListLatestMenusDecorator);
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
        tasks: container.resolve(TaskService) as unknown as NoopTaskService
    };
};

type Context = Awaited<ReturnType<typeof setup>>;

const createCopy = async (ctx: Context, syncMode: NavigationMenuSyncMode) => {
    const result = await ctx.container
        .resolve(CreateMenuCopyUseCase)
        .execute({ menuId: ctx.root.menuId, language: "de", syncMode });
    expect(result.isOk()).toBe(true);
    return result.value!.menu;
};

const build = async (ctx: Context) => {
    await ctx.container.resolve(TriggerGroupBuild).execute({ groupKeys: [ctx.root.menuId] });
    const input = ctx.tasks.triggered[ctx.tasks.triggered.length - 1].input as BuildGroupTaskInput;
    return runBuildTask(ctx.container, { input });
};

const copiesOf = async (ctx: Context, menuId: string) => {
    const result = await ctx.container.resolve(GetMenuCopiesUseCase).execute(menuId);
    expect(result.isOk()).toBe(true);
    return result.value!;
};

describe("GetMenuCopiesUseCase", () => {
    beforeEach(() => {
        resetBuildNodeTypeCalls();
        testPageTranslations["page-1"] = { de: "page-1-de" };
        testPageTranslations["page-2"] = { de: "page-2-de" };
        latestHooks.hidden = [];
    });

    it("returns the root with its title, language and status from the root and from a copy", async () => {
        const ctx = await setup();
        const copy = await createCopy(ctx, "manual");
        const root = {
            menuId: ctx.root.menuId,
            title: "Main",
            language: "en",
            status: "published",
            changesPending: false
        };

        const fromRoot = await copiesOf(ctx, ctx.root.menuId);
        expect(fromRoot.root).toEqual(root);

        const fromCopy = await copiesOf(ctx, copy.menuId);
        expect(fromCopy.root).toEqual(root);
        expect(fromCopy.copies.map(item => item.menuId)).toEqual([copy.menuId]);

        await ctx.container.resolve(UpdateMenuUseCase).execute({
            menuId: ctx.root.menuId,
            token: await tokenOf(ctx.container, ctx.root.menuId),
            title: "Main draft"
        });

        const withDraft = await copiesOf(ctx, ctx.root.menuId);
        expect(withDraft.root).toMatchObject({ status: "draft", changesPending: true });
        expect(withDraft.copies[0]).toMatchObject({ status: "draft", changesPending: false });
    });

    it("fails with a persistence error when the root has no latest revision", async () => {
        const ctx = await setup();
        const copy = await createCopy(ctx, "manual");
        latestHooks.hidden = [ctx.root.menuId];

        const result = await ctx.container.resolve(GetMenuCopiesUseCase).execute(copy.menuId);

        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/PersistenceError");
    });

    it("shows source changes of a manual copy until it is synced", async () => {
        const ctx = await setup();
        const copy = await createCopy(ctx, "manual");
        await build(ctx);

        const fresh = await copiesOf(ctx, ctx.root.menuId);
        expect(fresh.rootMenuId).toBe(ctx.root.menuId);
        expect(fresh.copies).toHaveLength(1);
        expect(fresh.copies[0]).toMatchObject({
            menuId: copy.menuId,
            language: "de",
            syncMode: "manual",
            sourceHasChanges: false,
            syncPending: false,
            syncRecommended: false
        });

        await ctx.container.resolve(UpdateMenuUseCase).execute({
            menuId: ctx.root.menuId,
            token: await tokenOf(ctx.container, ctx.root.menuId),
            tree: [{ ...rootTree[0], title: "About us" }, rootTree[1]]
        });
        await publishLatest(ctx.container, ctx.root.menuId);
        await build(ctx);

        const changed = await copiesOf(ctx, copy.menuId);
        expect(changed.rootMenuId).toBe(ctx.root.menuId);
        expect(changed.copies[0].sourceHasChanges).toBe(true);

        const synced = await ctx.container.resolve(SyncMenuCopyUseCase).execute(copy.menuId);
        expect(synced.isOk()).toBe(true);
        const input = ctx.tasks.triggered[ctx.tasks.triggered.length - 1]
            .input as BuildGroupTaskInput;
        await runBuildTask(ctx.container, { input });

        const after = await copiesOf(ctx, ctx.root.menuId);
        expect(after.copies[0]).toMatchObject({
            sourceHasChanges: false,
            syncPending: false,
            syncRecommended: false
        });
    });

    it("recommends a sync after a revision of a manual copy is deleted", async () => {
        const ctx = await setup();
        const copy = await createCopy(ctx, "manual");
        await build(ctx);
        await publishLatest(ctx.container, copy.menuId);
        const updated = await ctx.container.resolve(UpdateMenuUseCase).execute({
            menuId: copy.menuId,
            token: await tokenOf(ctx.container, copy.menuId),
            title: "Second"
        });
        expect(updated.isOk()).toBe(true);
        const deleted = await ctx.container
            .resolve(DeleteMenuRevisionUseCase)
            .execute(updated.value!.menu.id);
        expect(deleted.isOk()).toBe(true);

        const result = await copiesOf(ctx, ctx.root.menuId);
        expect(result.copies[0].syncRecommended).toBe(true);
        expect(result.copies[0].syncPending).toBe(false);
    });

    it("counts the translation flags of a publishWhenTranslated copy and its publish pending", async () => {
        const ctx = await setup();
        const copy = await createCopy(ctx, "publishWhenTranslated");
        await build(ctx);

        const result = await copiesOf(ctx, ctx.root.menuId);
        expect(result.copies[0]).toMatchObject({
            menuId: copy.menuId,
            syncMode: "publishWhenTranslated",
            publishPending: true,
            flags: { nodes: 2, needsTranslation: 2, missingTranslation: 0 }
        });
    });
});
