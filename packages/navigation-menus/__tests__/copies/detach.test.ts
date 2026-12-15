import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { Result } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestPageNodeType } from "~tests/helpers/buildNodeTypes.js";
import { resetBuildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { testPageTranslations } from "~tests/helpers/buildNodeTypes.js";
import { publishLatest } from "~tests/helpers/menus.js";
import { runBuildTask } from "~/testing/index.js";
import { NoopTaskService } from "~/testing/index.js";
import type { BuildGroupTaskInput } from "~/api/features/BuildGroupTask/types.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import { GetMenuUseCase } from "~/api/features/GetMenu/abstractions/index.js";
import { UpdateMenuUseCase } from "~/api/features/UpdateMenu/abstractions/index.js";
import { UpdateMenuRepository } from "~/api/features/UpdateMenu/abstractions/index.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { CreateMenuCopyUseCase } from "~/api/features/CreateMenuCopy/abstractions.js";
import { DetachMenuCopyUseCase } from "~/api/features/DetachMenuCopy/abstractions.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuGroupCreateInput } from "~/api/domain/NavigationMenuGroup.js";
import type { NavigationMenuGroupPatch } from "~/api/domain/NavigationMenuGroup.js";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSettingsStorageInput } from "~/api/domain/NavigationMenuSettingsRecord.js";

interface RecordHooks {
    /** Records `listByGroup` still shows instead of the stored ones. */
    stale: NavigationMenuSettingsRecord[];
    /** The next update that clears `source` fails without writing, once. */
    failDetachUpdate: boolean;
}

const recordHooks: RecordHooks = { stale: [], failDetachUpdate: false };

class HookedMenuSettingsRecords implements MenuSettingsRecordRepository.Interface {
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
        const stale = recordHooks.stale.filter(item => item.groupId === groupId);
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

    async update(menuId: string, patch: NavigationMenuSettingsStorageInput) {
        if (recordHooks.failDetachUpdate && patch.source === null) {
            recordHooks.failDetachUpdate = false;
            return Result.fail(NavigationMenuPersistenceError.from(new Error("Update failed.")));
        }
        return this.decoratee.update(menuId, patch);
    }

    delete(menuId: string) {
        return this.decoratee.delete(menuId);
    }
}

const HookedMenuSettingsRecordsDecorator = MenuSettingsRecordRepository.createDecorator({
    decorator: HookedMenuSettingsRecords,
    dependencies: []
});

interface TreeWriteHooks {
    /** Every update the detach writes to the tree fails without writing, while set. */
    failTreeWrites: boolean;
    writes: number;
}

const treeWriteHooks: TreeWriteHooks = { failTreeWrites: false, writes: 0 };

class HookedUpdateMenuRepository implements UpdateMenuRepository.Interface {
    constructor(private readonly decoratee: UpdateMenuRepository.Interface) {}

    async execute(input: UpdateMenuRepository.Input) {
        treeWriteHooks.writes++;
        if (treeWriteHooks.failTreeWrites) {
            return Result.fail(NavigationMenuPersistenceError.from(new Error("Write failed.")));
        }
        return this.decoratee.execute(input);
    }
}

const HookedUpdateMenuRepositoryDecorator = UpdateMenuRepository.createDecorator({
    decorator: HookedUpdateMenuRepository,
    dependencies: []
});

interface GroupCalls {
    creates: number;
    updateSlugs: number;
}

const groupCalls: GroupCalls = { creates: 0, updateSlugs: 0 };

class CountingMenuGroups implements MenuGroupRepository.Interface {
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

    listPage(after: string | undefined, limit: number) {
        return this.decoratee.listPage(after, limit);
    }

    create(group: NavigationMenuGroupCreateInput) {
        groupCalls.creates++;
        return this.decoratee.create(group);
    }

    updateSlug(groupId: string, slug: string) {
        groupCalls.updateSlugs++;
        return this.decoratee.updateSlug(groupId, slug);
    }

    update(groupId: string, patch: NavigationMenuGroupPatch) {
        return this.decoratee.update(groupId, patch);
    }

    delete(groupId: string) {
        return this.decoratee.delete(groupId);
    }
}

const CountingMenuGroupsDecorator = MenuGroupRepository.createDecorator({
    decorator: CountingMenuGroups,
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

const setup = async () => {
    const { container } = await useHandler({
        register: c => {
            c.register(TestLinkNodeType);
            c.register(TestPageNodeType);
            c.registerDecorator(HookedMenuSettingsRecordsDecorator);
            c.registerDecorator(CountingMenuGroupsDecorator);
            c.registerDecorator(HookedUpdateMenuRepositoryDecorator);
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
            .execute({ menuId: root.menuId, language: "de", syncMode: "publish" })
    ).value!.menu;
    groupCalls.creates = 0;
    groupCalls.updateSlugs = 0;
    return {
        container: container as Container,
        root,
        copy,
        records: container.resolve(MenuSettingsRecordRepository),
        groups: container.resolve(MenuGroupRepository),
        builds: container.resolve(MenuBuildRepository),
        detach: container.resolve(DetachMenuCopyUseCase),
        tasks: container.resolve(TaskService) as unknown as NoopTaskService
    };
};

type Context = Awaited<ReturnType<typeof setup>>;

const runTriggered = async (ctx: Context, from: number) => {
    for (const task of ctx.tasks.triggered.slice(from)) {
        await runBuildTask(ctx.container, { input: task.input as BuildGroupTaskInput });
    }
};

describe("DetachMenuCopyUseCase", () => {
    beforeEach(() => {
        resetBuildNodeTypeCalls();
        testPageTranslations["page-1"] = { de: "page-1-de" };
        recordHooks.stale = [];
        recordHooks.failDetachUpdate = false;
        treeWriteHooks.failTreeWrites = false;
        treeWriteHooks.writes = 0;
        groupCalls.creates = 0;
        groupCalls.updateSlugs = 0;
    });

    it("moves the copy into its own group, triggers both groups and rebuilds under the new slug", async () => {
        const ctx = await setup();
        await runTriggered(ctx, 0);
        expect((await ctx.builds.get({ slug: "main", language: "de" })).value).not.toBeNull();
        const before = ctx.tasks.triggered.length;

        const result = await ctx.detach.execute({ menuId: ctx.copy.menuId, slug: "haupt" });

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual({
            groupId: ctx.copy.menuId,
            rootMenuId: ctx.copy.menuId,
            slug: "haupt",
            duplicating: false
        });
        const record = (await ctx.records.get(ctx.copy.menuId)).value!;
        expect(record.groupId).toBe(ctx.copy.menuId);
        expect(record.source).toBeUndefined();
        expect(record.syncMode).toBeUndefined();
        expect(record.clonedSourceHash).toBeUndefined();
        expect(record.adoptRequestedAt).toBeUndefined();

        const triggered = ctx.tasks.triggered.slice(before);
        const groupKeys = triggered
            .map(task => task.input as BuildGroupTaskInput)
            .map(input => input.groupKey);
        const expectedKeys = [ctx.root.menuId, ctx.copy.menuId].sort();
        expect([...groupKeys].sort()).toEqual(expectedKeys);

        await runTriggered(ctx, before);
        expect((await ctx.builds.get({ slug: "main", language: "de" })).value).toBeNull();
        expect((await ctx.builds.get({ slug: "main", language: "en" })).value).not.toBeNull();
        const moved = (await ctx.builds.get({ slug: "haupt", language: "de" })).value;
        expect(moved).not.toBeNull();
        expect(moved!.groupId).toBe(ctx.copy.menuId);
    });

    it("does not rebuild the copy under the old slug when the old group still lists its old record", async () => {
        const ctx = await setup();
        await runTriggered(ctx, 0);
        const listed = (await ctx.records.get(ctx.copy.menuId)).value!;
        const before = ctx.tasks.triggered.length;

        const result = await ctx.detach.execute({ menuId: ctx.copy.menuId, slug: "haupt" });
        expect(result.isOk()).toBe(true);
        recordHooks.stale = [listed];
        await runTriggered(ctx, before);

        expect((await ctx.builds.get({ slug: "main", language: "de" })).value).toBeNull();
        expect((await ctx.builds.get({ slug: "haupt", language: "de" })).value).not.toBeNull();
    });

    it("fails with a taken slug and leaves the copy a copy", async () => {
        const ctx = await setup();
        const before = ctx.tasks.triggered.length;

        const result = await ctx.detach.execute({ menuId: ctx.copy.menuId, slug: "main" });

        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/MenuGroup/SlugTaken");
        expect((await ctx.records.get(ctx.copy.menuId)).value!.source).toBe(ctx.root.menuId);
        expect((await ctx.groups.get(ctx.copy.menuId)).value).toBeNull();
        expect(ctx.tasks.triggered.length).toBe(before);
    });

    it("fails with a slug held by another group's build", async () => {
        const ctx = await setup();
        const saved = await ctx.builds.save({
            menuId: "menu-foreign",
            groupId: "group-foreign",
            slug: "leftover",
            fingerprint: { nodeTypes: {}, nodeFields: "", settings: "", contributions: {} },
            resolvedTree: [],
            nodeIssues: {},
            builtAt: "2026-01-01T00:00:00.000Z"
        });
        expect(saved.isOk()).toBe(true);

        const result = await ctx.detach.execute({ menuId: ctx.copy.menuId, slug: "leftover" });

        expect(result.error!.code).toBe("NavigationMenus/MenuGroup/SlugTaken");
        expect(groupCalls.creates).toBe(0);
    });

    it("rejects an invalid slug and an unknown menu", async () => {
        const ctx = await setup();

        const invalid = await ctx.detach.execute({ menuId: ctx.copy.menuId, slug: "Not Valid!" });
        expect(invalid.error!.code).toBe("NavigationMenus/Menu/ValidationError");

        const unknown = await ctx.detach.execute({ menuId: "nope", slug: "haupt" });
        expect(unknown.error!.code).toBe("NavigationMenus/Menu/NotFound");
    });

    it("fails for a copy of a duplicating group before any write", async () => {
        const ctx = await setup();
        await ctx.groups.update(ctx.root.menuId, { duplicating: true });
        const before = ctx.tasks.triggered.length;

        const result = await ctx.detach.execute({ menuId: ctx.copy.menuId, slug: "haupt" });

        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/Duplicating");
        expect(result.error!.message).toBe(
            `Navigation menu group "${ctx.root.menuId}" is being duplicated.`
        );
        const record = (await ctx.records.get(ctx.copy.menuId)).value!;
        expect(record.groupId).toBe(ctx.root.menuId);
        expect(record.source).toBe(ctx.root.menuId);
        expect((await ctx.groups.get(ctx.copy.menuId)).value).toBeNull();
        expect(groupCalls.creates).toBe(0);
        expect(groupCalls.updateSlugs).toBe(0);
        expect(ctx.tasks.triggered.length).toBe(before);
    });

    it("rejects a root as not a copy", async () => {
        const ctx = await setup();

        const result = await ctx.detach.execute({ menuId: ctx.root.menuId, slug: "other" });

        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotACopy");
    });

    it("succeeds when repeated after a detach whose record update failed", async () => {
        const ctx = await setup();
        recordHooks.failDetachUpdate = true;

        const failed = await ctx.detach.execute({ menuId: ctx.copy.menuId, slug: "haupt" });
        expect(failed.isFail()).toBe(true);
        expect((await ctx.groups.get(ctx.copy.menuId)).value!.slug).toBe("haupt");
        expect((await ctx.records.get(ctx.copy.menuId)).value!.source).toBe(ctx.root.menuId);

        const retried = await ctx.detach.execute({ menuId: ctx.copy.menuId, slug: "haupt" });

        expect(retried.isOk()).toBe(true);
        expect((await ctx.records.get(ctx.copy.menuId)).value!.source).toBeUndefined();
        expect((await ctx.groups.get(ctx.copy.menuId)).value!.slug).toBe("haupt");
        expect(groupCalls.creates).toBe(1);
        expect(groupCalls.updateSlugs).toBe(0);
    });

    it("renames the group a half-done detach left when retried with another slug", async () => {
        const ctx = await setup();
        recordHooks.failDetachUpdate = true;
        await ctx.detach.execute({ menuId: ctx.copy.menuId, slug: "haupt" });

        const retried = await ctx.detach.execute({ menuId: ctx.copy.menuId, slug: "start" });

        expect(retried.isOk()).toBe(true);
        expect(retried.value!.slug).toBe("start");
        expect((await ctx.groups.get(ctx.copy.menuId)).value!.slug).toBe("start");
        expect(groupCalls.creates).toBe(1);
        expect(groupCalls.updateSlugs).toBe(1);
        expect((await ctx.records.get(ctx.copy.menuId)).value!.groupId).toBe(ctx.copy.menuId);
    });

    it("succeeds when the build triggers fail", async () => {
        const ctx = await setup();
        const before = ctx.tasks.triggered.length;
        ctx.tasks.nextFailure = new Error("No task.");

        const result = await ctx.detach.execute({ menuId: ctx.copy.menuId, slug: "haupt" });

        expect(result.isOk()).toBe(true);
        const triggered = ctx.tasks.triggered.slice(before);
        const groupKeys = triggered
            .map(task => task.input as BuildGroupTaskInput)
            .map(input => input.groupKey);
        expect(groupKeys).toHaveLength(1);
        expect([ctx.root.menuId, ctx.copy.menuId]).toContain(groupKeys[0]);
        expect((await ctx.records.get(ctx.copy.menuId)).value!.source).toBeUndefined();
    });
    describe("copy flags in the tree", () => {
        const hasCopyFlags = (tree: NavigationMenuNode[]): boolean => {
            return tree.some(
                node =>
                    node.sourceNodeId !== undefined ||
                    node.sourceTextHash !== undefined ||
                    node.excludedFromSync !== undefined ||
                    node.restorePending !== undefined ||
                    node.needsTranslation !== undefined ||
                    node.missingTranslation !== undefined ||
                    node.changedBySync !== undefined ||
                    node.movedBySync !== undefined ||
                    hasCopyFlags(node.children)
            );
        };

        const latestOf = async (ctx: Context) => {
            return (
                await ctx.container.resolve(GetMenuUseCase).execute({ menuId: ctx.copy.menuId })
            ).value!;
        };

        const addTombstone = async (ctx: Context) => {
            const { menu, token } = await latestOf(ctx);
            const tombstone: NavigationMenuNode = {
                id: "node-gone01",
                type: "testPage",
                title: "Gone",
                data: { pageId: "page-1" },
                extensions: {},
                sourceNodeId: "node-gone01",
                excludedFromSync: true,
                restorePending: true,
                children: []
            };
            const written = await ctx.container.resolve(UpdateMenuRepository).execute({
                menuId: ctx.copy.menuId,
                tree: [...menu.tree, tombstone]
            });
            expect(written.isOk()).toBe(true);
            return token;
        };

        it("clears sync fields, source links and tombstones from an unlocked draft in place", async () => {
            const ctx = await setup();
            await addTombstone(ctx);
            const before = (await latestOf(ctx)).menu;
            expect(hasCopyFlags(before.tree)).toBe(true);
            expect(before.status).toBe("draft");

            const result = await ctx.detach.execute({ menuId: ctx.copy.menuId, slug: "haupt" });

            expect(result.isOk()).toBe(true);
            const after = (await latestOf(ctx)).menu;
            expect(after.id).toBe(before.id);
            expect(after.version).toBe(before.version);
            expect(hasCopyFlags(after.tree)).toBe(false);
            expect(after.tree.map(node => node.id)).toEqual(["node-aaaaaa"]);
        });

        it("writes a new draft revision when the latest revision is published", async () => {
            const ctx = await setup();
            await addTombstone(ctx);
            await publishLatest(ctx.container, ctx.copy.menuId);
            const before = (await latestOf(ctx)).menu;
            expect(before.status).toBe("published");

            const result = await ctx.detach.execute({ menuId: ctx.copy.menuId, slug: "haupt" });

            expect(result.isOk()).toBe(true);
            const after = (await latestOf(ctx)).menu;
            expect(after.version).toBe(before.version + 1);
            expect(after.status).toBe("draft");
            expect(hasCopyFlags(after.tree)).toBe(false);
        });

        it("writes no revision when the tree has no copy flags", async () => {
            const ctx = await setup();
            const { menu } = await latestOf(ctx);
            const clean = await ctx.container.resolve(UpdateMenuRepository).execute({
                menuId: ctx.copy.menuId,
                tree: rootTree
            });
            expect(clean.isOk()).toBe(true);
            const before = (await latestOf(ctx)).menu;
            expect(before.id).toBe(menu.id);
            treeWriteHooks.writes = 0;

            const result = await ctx.detach.execute({ menuId: ctx.copy.menuId, slug: "haupt" });

            expect(result.isOk()).toBe(true);
            expect(treeWriteHooks.writes).toBe(0);
            const after = (await latestOf(ctx)).menu;
            expect(after.id).toBe(before.id);
            expect(after.savedOn).toBe(before.savedOn);
        });

        it("succeeds when the tree write fails and the next editor save clears the flags", async () => {
            const ctx = await setup();
            await addTombstone(ctx);
            treeWriteHooks.failTreeWrites = true;

            const result = await ctx.detach.execute({ menuId: ctx.copy.menuId, slug: "haupt" });

            expect(result.isOk()).toBe(true);
            expect((await ctx.records.get(ctx.copy.menuId)).value!.source).toBeUndefined();
            const stale = await latestOf(ctx);
            expect(hasCopyFlags(stale.menu.tree)).toBe(true);

            treeWriteHooks.failTreeWrites = false;
            const saved = await ctx.container.resolve(UpdateMenuUseCase).execute({
                menuId: ctx.copy.menuId,
                token: stale.token,
                tree: stale.menu.tree
            });

            expect(saved.isOk()).toBe(true);
            expect(hasCopyFlags((await latestOf(ctx)).menu.tree)).toBe(false);
        });
    });
});
