import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { Result } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestPageNodeType } from "~tests/helpers/buildNodeTypes.js";
import { resetBuildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { testPageTranslations } from "~tests/helpers/buildNodeTypes.js";
import { NoopTaskService } from "~/testing/index.js";
import { FakeBuildTaskStatus } from "~/testing/index.js";
import { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { CreateMenuCopyUseCase } from "~/api/features/CreateMenuCopy/abstractions.js";
import { DuplicateMenuGroupUseCase } from "~/api/features/DuplicateMenuGroup/abstractions.js";
import { RetryMenuGroupDuplicateUseCase } from "~/api/features/RetryMenuGroupDuplicate/abstractions.js";
import { GetMenuGroupDuplicateStatusUseCase } from "~/api/features/GetMenuGroupDuplicateStatus/abstractions.js";
import { ListMenusUseCase } from "~/api/features/ListMenus/abstractions/index.js";
import { GetMenuUseCase } from "~/api/features/GetMenu/abstractions/index.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { DeleteMenuUseCase } from "~/api/features/DeleteMenu/abstractions/index.js";
import { NAVIGATION_MENUS_DUPLICATE_GROUP_TASK } from "~/api/domain/constants.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import type { NavigationMenuGroupCreateInput } from "~/api/domain/NavigationMenuGroup.js";
import type { NavigationMenuGroupPatch } from "~/api/domain/NavigationMenuGroup.js";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSettingsStorageInput } from "~/api/domain/NavigationMenuSettingsRecord.js";

interface CreateFailures {
    /** The next group create fails without writing, once. */
    groupOnce: boolean;
    /** The next settings record create fails without writing, once. */
    recordOnce: boolean;
}

const createFailures: CreateFailures = { groupOnce: false, recordOnce: false };

class FailingMenuGroupRepository implements MenuGroupRepository.Interface {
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
    async create(group: NavigationMenuGroupCreateInput) {
        if (createFailures.groupOnce) {
            createFailures.groupOnce = false;
            return Result.fail(NavigationMenuPersistenceError.from(new Error("Group failed.")));
        }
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

const FailingMenuGroupRepositoryDecorator = MenuGroupRepository.createDecorator({
    decorator: FailingMenuGroupRepository,
    dependencies: []
});

class FailingMenuSettingsRecordRepository implements MenuSettingsRecordRepository.Interface {
    constructor(private readonly decoratee: MenuSettingsRecordRepository.Interface) {}
    get(menuId: string) {
        return this.decoratee.get(menuId);
    }
    getMany(menuIds: string[]) {
        return this.decoratee.getMany(menuIds);
    }
    listByGroup(groupId: string) {
        return this.decoratee.listByGroup(groupId);
    }
    listByMenuIds(menuIds: string[]) {
        return this.decoratee.listByMenuIds(menuIds);
    }
    listByWatchIds(watchIds: string[]) {
        return this.decoratee.listByWatchIds(watchIds);
    }
    async create(record: NavigationMenuSettingsRecord) {
        if (createFailures.recordOnce) {
            createFailures.recordOnce = false;
            return Result.fail(NavigationMenuPersistenceError.from(new Error("Record failed.")));
        }
        return this.decoratee.create(record);
    }
    update(menuId: string, patch: NavigationMenuSettingsStorageInput) {
        return this.decoratee.update(menuId, patch);
    }
    delete(menuId: string) {
        return this.decoratee.delete(menuId);
    }
}

const FailingMenuSettingsRecordRepositoryDecorator = MenuSettingsRecordRepository.createDecorator({
    decorator: FailingMenuSettingsRecordRepository,
    dependencies: []
});

const rootTree = [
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
        register: (c: Container) => {
            c.register(TestLinkNodeType);
            c.register(TestPageNodeType);
            c.registerDecorator(FailingMenuGroupRepositoryDecorator);
            c.registerDecorator(FailingMenuSettingsRecordRepositoryDecorator);
        }
    }).handle();
    const root = (
        await container
            .resolve(CreateMenuUseCase)
            .execute({ title: "Main", slug: "main", language: "en", tree: rootTree })
    ).value!.menu;
    await container
        .resolve(CreateMenuCopyUseCase)
        .execute({ menuId: root.menuId, language: "de", syncMode: "manual" });
    const tasks = container.resolve(TaskService) as unknown as NoopTaskService;
    // The copy's build trigger is not part of what these tests count.
    tasks.triggered.length = 0;
    return {
        root,
        duplicate: container.resolve(DuplicateMenuGroupUseCase),
        retry: container.resolve(RetryMenuGroupDuplicateUseCase),
        status: container.resolve(GetMenuGroupDuplicateStatusUseCase),
        list: container.resolve(ListMenusUseCase),
        getMenu: container.resolve(GetMenuUseCase),
        deleteMenu: container.resolve(DeleteMenuUseCase),
        groups: container.resolve(MenuGroupRepository),
        records: container.resolve(MenuSettingsRecordRepository),
        tasks,
        taskStatus: container.resolve(BuildTaskStatus) as unknown as FakeBuildTaskStatus
    };
};

describe("DuplicateMenuGroupUseCase", () => {
    beforeEach(() => {
        resetBuildNodeTypeCalls();
        testPageTranslations["page-1"] = { de: "page-1-de" };
        createFailures.groupOnce = false;
        createFailures.recordOnce = false;
    });

    it("writes a duplicating root, its group and record, and starts one task", async () => {
        const ctx = await setup();
        const result = await ctx.duplicate.execute({
            menuId: ctx.root.menuId,
            slug: "main-two",
            title: "Main two"
        });

        expect(result.isOk()).toBe(true);
        const group = result.value!;
        expect(group.duplicating).toBe(true);
        expect(group.duplicateOf).toBe(ctx.root.menuId);
        expect(group.rootMenuId).toBe(group.groupId);
        expect(group.slug).toBe("main-two");
        expect(group.duplicateTaskId).toBe("task-1");

        expect(ctx.tasks.triggered).toHaveLength(1);
        expect(ctx.tasks.triggered[0].definition).toBe(NAVIGATION_MENUS_DUPLICATE_GROUP_TASK);
        expect(ctx.tasks.triggered[0].input).toEqual({ groupId: group.groupId });

        const menu = (await ctx.getMenu.execute({ menuId: group.groupId })).value!.menu;
        expect(menu.title).toBe("Main two");
        expect(menu.language).toBe("en");
        expect(menu.status).toBe("draft");
        expect(menu.tree).toEqual(rootTree);

        const record = (await ctx.records.get(group.groupId)).value!;
        expect(record.groupId).toBe(group.groupId);
        expect(record.source).toBeUndefined();
        expect(record.editorWatchIds).toEqual(["testPage:page-1"]);

        const listed = (await ctx.list.execute()).value!.items;
        const item = listed.find(entry => entry.menuId === group.groupId);
        expect(item?.duplicating).toBe(true);
    });

    it("refuses a taken slug without writing or starting a task", async () => {
        const ctx = await setup();
        const result = await ctx.duplicate.execute({
            menuId: ctx.root.menuId,
            slug: "main",
            title: "Again"
        });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/MenuGroup/SlugTaken");
        expect(ctx.tasks.triggered).toHaveLength(0);
        expect((await ctx.list.execute()).value!.items).toHaveLength(2);
    });

    it("duplicates the group of a copy from its root", async () => {
        const ctx = await setup();
        const copies = (await ctx.records.listByGroup(ctx.root.menuId)).value!;
        const copy = copies.find(record => record.source)!;
        const result = await ctx.duplicate.execute({
            menuId: copy.menuId,
            slug: "main-two",
            title: "Main two"
        });
        expect(result.value!.duplicateOf).toBe(ctx.root.menuId);
    });

    it("returns a trigger failure and keeps the duplicating root for retry", async () => {
        const ctx = await setup();
        ctx.tasks.nextFailure = new Error("No tasks today.");
        const result = await ctx.duplicate.execute({
            menuId: ctx.root.menuId,
            slug: "main-two",
            title: "Main two"
        });
        expect(result.isFail()).toBe(true);
        expect(result.error!.message).toContain("No tasks today.");
        expect(ctx.tasks.triggered).toHaveLength(0);

        const item = (await ctx.list.execute()).value!.items.find(
            entry => entry.title === "Main two"
        );
        expect(item?.duplicating).toBe(true);

        const retried = await ctx.retry.execute(item!.menuId);
        expect(retried.isOk()).toBe(true);
        expect(ctx.tasks.triggered).toHaveLength(1);
        expect(ctx.tasks.triggered[0].input).toEqual({ groupId: item!.menuId });
        const group = (await ctx.groups.get(item!.menuId)).value!;
        expect(group.duplicateTaskId).toBe("task-1");
    });
    it("leaves nothing that holds the slug when the group write fails, and the same duplicate succeeds again", async () => {
        const ctx = await setup();
        createFailures.groupOnce = true;
        const failed = await ctx.duplicate.execute({
            menuId: ctx.root.menuId,
            slug: "main-two",
            title: "Main two"
        });
        expect(failed.isFail()).toBe(true);
        expect(failed.error!.message).toContain("Group failed.");
        expect(ctx.tasks.triggered).toHaveLength(0);
        expect((await ctx.groups.findBySlug("main-two")).value).toBeNull();

        // The half-written root holds no slug; it is listed without a group and can be deleted.
        const leftover = (await ctx.list.execute()).value!.items.find(
            entry => entry.title === "Main two"
        )!;
        expect(leftover.groupId).toBe("");
        expect(leftover.duplicating).toBe(false);
        expect((await ctx.deleteMenu.execute(leftover.menuId)).isOk()).toBe(true);
        // The delete's build trigger is not part of what these tests count.
        ctx.tasks.triggered.length = 0;

        const again = await ctx.duplicate.execute({
            menuId: ctx.root.menuId,
            slug: "main-two",
            title: "Main two"
        });
        expect(again.isOk()).toBe(true);
        expect(again.value!.duplicating).toBe(true);
        expect((await ctx.records.get(again.value!.groupId)).value!.groupId).toBe(
            again.value!.groupId
        );
        expect(ctx.tasks.triggered).toHaveLength(1);
    });

    it("leaves nothing that holds the slug when the root's record write fails, and the same duplicate succeeds again", async () => {
        const ctx = await setup();
        createFailures.recordOnce = true;
        const failed = await ctx.duplicate.execute({
            menuId: ctx.root.menuId,
            slug: "main-two",
            title: "Main two"
        });
        expect(failed.isFail()).toBe(true);
        expect(failed.error!.message).toContain("Record failed.");
        expect(ctx.tasks.triggered).toHaveLength(0);
        expect((await ctx.groups.findBySlug("main-two")).value).toBeNull();

        const leftover = (await ctx.list.execute()).value!.items.find(
            entry => entry.title === "Main two"
        )!;
        expect(leftover.groupId).toBe("");
        expect((await ctx.deleteMenu.execute(leftover.menuId)).isOk()).toBe(true);
        // The delete's build trigger is not part of what these tests count.
        ctx.tasks.triggered.length = 0;

        const again = await ctx.duplicate.execute({
            menuId: ctx.root.menuId,
            slug: "main-two",
            title: "Main two"
        });
        expect(again.isOk()).toBe(true);
        const item = (await ctx.list.execute()).value!.items.find(
            entry => entry.menuId === again.value!.groupId
        );
        expect(item?.duplicating).toBe(true);
        expect(ctx.tasks.triggered).toHaveLength(1);
    });
});

describe("RetryMenuGroupDuplicateUseCase", () => {
    it("does nothing while the task is active", async () => {
        const ctx = await setup();
        const group = (
            await ctx.duplicate.execute({
                menuId: ctx.root.menuId,
                slug: "main-two",
                title: "Main two"
            })
        ).value!;
        ctx.taskStatus.active.set("task-1", true);

        const result = await ctx.retry.execute(group.groupId);
        expect(result.isOk()).toBe(true);
        expect(ctx.tasks.triggered).toHaveLength(1);
    });

    it("starts a new task once the previous one is not active", async () => {
        const ctx = await setup();
        const group = (
            await ctx.duplicate.execute({
                menuId: ctx.root.menuId,
                slug: "main-two",
                title: "Main two"
            })
        ).value!;

        const result = await ctx.retry.execute(group.groupId);
        expect(result.isOk()).toBe(true);
        expect(ctx.tasks.triggered).toHaveLength(2);
        expect((await ctx.groups.get(group.groupId)).value!.duplicateTaskId).toBe("task-2");
    });

    it("returns a trigger failure", async () => {
        const ctx = await setup();
        const group = (
            await ctx.duplicate.execute({
                menuId: ctx.root.menuId,
                slug: "main-two",
                title: "Main two"
            })
        ).value!;
        ctx.tasks.nextFailure = new Error("No tasks today.");
        const result = await ctx.retry.execute(group.groupId);
        expect(result.isFail()).toBe(true);
    });

    it("refuses a group that is not duplicating", async () => {
        const ctx = await setup();
        const result = await ctx.retry.execute(ctx.root.menuId);
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/ValidationError");
        expect(ctx.tasks.triggered).toHaveLength(0);
    });
});

describe("GetMenuGroupDuplicateStatusUseCase", () => {
    it("reports running and the counts of the new and the old group", async () => {
        const ctx = await setup();
        const group = (
            await ctx.duplicate.execute({
                menuId: ctx.root.menuId,
                slug: "main-two",
                title: "Main two"
            })
        ).value!;

        ctx.taskStatus.active.set("task-1", true);
        const running = await ctx.status.execute(group.groupId);
        expect(running.value).toEqual({ duplicating: true, running: true, created: 1, total: 2 });

        ctx.taskStatus.active.set("task-1", false);
        const idle = await ctx.status.execute(group.groupId);
        expect(idle.value).toEqual({ duplicating: true, running: false, created: 1, total: 2 });
    });
});
