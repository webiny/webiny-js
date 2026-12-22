import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { useHandler } from "~tests/helpers/useHandler.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { CreateMenuRepository } from "~/api/features/CreateMenu/abstractions/index.js";
import { ListMenusUseCase } from "~/api/features/ListMenus/abstractions/index.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { DuplicateMenuId } from "~/api/domain/DuplicateMenuId.js";

const setup = async () => {
    const { container } = await useHandler().handle();
    const created = await container
        .resolve(CreateMenuUseCase)
        .execute({ title: "Main", slug: "main" });
    return { container, menu: created.value!.menu };
};

describe("DuplicateMenuId", () => {
    it("is 24 hex chars and stable", () => {
        const id = DuplicateMenuId.from("old123", "group1").toString();
        expect(id).toMatch(/^[0-9a-f]{24}$/);
        expect(DuplicateMenuId.from("old123", "group1").toString()).toBe(id);
    });

    it("differs per group and per menu", () => {
        expect(DuplicateMenuId.from("old123", "group1").toString()).not.toBe(
            DuplicateMenuId.from("old123", "group2").toString()
        );
        expect(DuplicateMenuId.from("old123", "group1").toString()).not.toBe(
            DuplicateMenuId.from("old456", "group1").toString()
        );
    });
});

describe("CreateMenuRepository with an id and settings", () => {
    it("creates the entry with the given id and settings", async () => {
        const { container } = await setup();
        const id = DuplicateMenuId.from("old123", "group1").toString();
        const result = await container.resolve(CreateMenuRepository).execute({
            id,
            title: "Copy",
            nodes: [],
            settings: { colour: "red" }
        });

        expect(result.isOk()).toBe(true);
        expect(result.value!.menuId).toBe(id);
        expect(result.value!.settings).toEqual({ colour: "red" });
    });

    it("generates an id when none is given", async () => {
        const { container } = await setup();
        const result = await container
            .resolve(CreateMenuRepository)
            .execute({ title: "Other", nodes: [] });
        expect(result.isOk()).toBe(true);
        expect(result.value!.menuId).toMatch(/^[0-9a-z]+$/);
        expect(result.value!.settings).toEqual({});
    });
});

describe("MenuGroupRepository.update", () => {
    it("sets and clears the duplicate fields", async () => {
        const { container, menu } = await setup();
        const groups = container.resolve(MenuGroupRepository);

        const started = await groups.update(menu.menuId, {
            duplicating: true,
            duplicateTaskId: "task-1"
        });
        expect(started.value).toMatchObject({ duplicating: true, duplicateTaskId: "task-1" });

        const read = (await groups.get(menu.menuId)).value!;
        expect(read).toMatchObject({ duplicating: true, duplicateTaskId: "task-1", slug: "main" });

        const done = await groups.update(menu.menuId, {
            duplicating: false,
            duplicateTaskId: null
        });
        expect(done.value!.duplicating).toBe(false);
        expect(done.value!.duplicateTaskId).toBeUndefined();
        expect((await groups.get(menu.menuId)).value!.duplicateTaskId).toBeUndefined();
    });

    it("fails with not found for a missing group and creates nothing", async () => {
        const { container } = await setup();
        const groups = container.resolve(MenuGroupRepository);

        const result = await groups.update("missing123", { duplicating: true });

        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotFound");
        expect((await groups.get("missing123")).value).toBeNull();
    });

    it("creates a group that is duplicating with its source", async () => {
        const { container } = await setup();
        const groups = container.resolve(MenuGroupRepository);
        const created = await groups.create({
            groupId: "newgroup1",
            rootMenuId: "newroot1",
            slug: "dup",
            duplicating: true,
            duplicateOf: "oldgroup1"
        });
        expect(created.value).toMatchObject({ duplicating: true, duplicateOf: "oldgroup1" });
    });
});

describe("duplicating is exposed", () => {
    it("lists items of a duplicating group as duplicating", async () => {
        const { container, menu } = await setup();
        await container.resolve(MenuGroupRepository).update(menu.menuId, { duplicating: true });

        const { items } = (await container.resolve(ListMenusUseCase).execute()).value!;

        expect(items.find(item => item.menuId === menu.menuId)!.duplicating).toBe(true);
    });
});
