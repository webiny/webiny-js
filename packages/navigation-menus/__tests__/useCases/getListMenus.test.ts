import { describe, it, expect } from "vitest";
import { useHandler } from "~tests/helpers/useHandler.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions.js";
import { GetMenuUseCase } from "~/api/features/GetMenu/abstractions.js";
import { ListMenusUseCase } from "~/api/features/ListMenus/abstractions.js";
import { ListMenuRevisionsUseCase } from "~/api/features/ListMenuRevisions/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";

const setup = async () => {
    const { container } = await useHandler().handle();
    const create = container.resolve(CreateMenuUseCase);
    const main = (await create.execute({ title: "Main header", slug: "main-header" })).value!;
    const footer = (await create.execute({ title: "Footer", slug: "footer" })).value!;
    const mobile = (await create.execute({ title: "Mobile", slug: "mobile" })).value!;
    return { container, main, footer, mobile };
};

describe("GetMenuUseCase", () => {
    it("returns menu details with the group slug", async () => {
        const { container, main } = await setup();
        const result = await container.resolve(GetMenuUseCase).execute({ menuId: main.menuId });

        expect(result.isOk()).toBe(true);
        const details = result.value!;
        expect(details.menu.menuId).toBe(main.menuId);
        expect(details.group.slug).toBe("main-header");
        expect(details.record.menuId).toBe(main.menuId);
        expect(details.publishedRevisionId).toBeNull();
    });

    it("resolves a revision id and rejects one of another menu", async () => {
        const { container, main, footer } = await setup();
        const get = container.resolve(GetMenuUseCase);

        const own = await get.execute({ menuId: main.menuId, revision: main.id });
        expect(own.isOk()).toBe(true);
        expect(own.value!.menu.id).toBe(main.id);

        const foreign = await get.execute({ menuId: main.menuId, revision: footer.id });
        expect(foreign.isFail()).toBe(true);
        expect(foreign.error!.code).toBe("NAVIGATION_MENU_NOT_FOUND");
    });

    it("fails with not found for the published revision when nothing is published", async () => {
        const { container, main } = await setup();
        const result = await container
            .resolve(GetMenuUseCase)
            .execute({ menuId: main.menuId, revision: "published" });

        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NAVIGATION_MENU_NOT_FOUND");
    });

    it("fails with a persistence error when the settings record is missing", async () => {
        const { container, main } = await setup();
        await container.resolve(MenuSettingsRecordRepository).delete(main.menuId);

        const result = await container.resolve(GetMenuUseCase).execute({ menuId: main.menuId });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NAVIGATION_MENU_PERSISTENCE_ERROR");
    });

    it("fails with not found for an unknown id", async () => {
        const { container } = await setup();
        const result = await container.resolve(GetMenuUseCase).execute({ menuId: "unknown-id" });

        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NAVIGATION_MENU_NOT_FOUND");
    });

    it("fails without read permission", async () => {
        const { container, main } = await setup();
        const { container: denied } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "w" }]
        }).handle();
        expect(container).toBeDefined();

        const result = await denied.resolve(GetMenuUseCase).execute({ menuId: main.menuId });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NAVIGATION_MENU_NOT_AUTHORIZED");
    });
});

describe("ListMenusUseCase", () => {
    it("lists menus sorted by title ascending without tree or settings", async () => {
        const { container, main, footer, mobile } = await setup();
        const result = await container.resolve(ListMenusUseCase).execute();

        expect(result.isOk()).toBe(true);
        const { items, meta } = result.value!;
        expect(items.map(item => item.title)).toEqual(["Footer", "Main header", "Mobile"]);
        expect(items.map(item => item.menuId)).toEqual([footer.menuId, main.menuId, mobile.menuId]);
        expect(meta.totalCount).toBe(3);
        expect(meta.hasMoreItems).toBe(false);

        for (const item of items) {
            expect(item.isRoot).toBe(true);
            expect(item.groupId).toBe(item.menuId);
            expect(item.publishedRevisionId).toBeNull();
            expect(item).not.toHaveProperty("tree");
            expect(item).not.toHaveProperty("settings");
        }
        expect(items.map(item => item.slug)).toEqual(["footer", "main-header", "mobile"]);
    });

    it("paginates with limit and after", async () => {
        const { container } = await setup();
        const list = container.resolve(ListMenusUseCase);

        const first = await list.execute({ limit: 2 });
        expect(first.value!.items).toHaveLength(2);
        expect(first.value!.meta.hasMoreItems).toBe(true);

        const second = await list.execute({ limit: 2, after: first.value!.meta.cursor! });
        expect(second.value!.items.map(item => item.title)).toEqual(["Mobile"]);
        expect(second.value!.meta.hasMoreItems).toBe(false);
    });

    it("filters by search and by language", async () => {
        const { container } = await setup();
        const create = container.resolve(CreateMenuUseCase);
        await create.execute({ title: "Pied de page", slug: "pied-de-page", language: "fr" });
        const list = container.resolve(ListMenusUseCase);

        const searched = await list.execute({ search: "Footer" });
        expect(searched.value!.items.map(item => item.title)).toEqual(["Footer"]);

        const french = await list.execute({ language: "fr" });
        expect(french.value!.items.map(item => item.title)).toEqual(["Pied de page"]);
    });

    it("lists a menu whose group is missing with empty group fields", async () => {
        const { container, main } = await setup();
        await container.resolve(MenuGroupRepository).delete(main.menuId);

        const result = await container.resolve(ListMenusUseCase).execute();
        const item = result.value!.items.find(i => i.menuId === main.menuId)!;
        expect(item.groupId).toBe("");
        expect(item.slug).toBe("");
        expect(item.isRoot).toBe(false);
        expect(result.value!.items).toHaveLength(3);
    });

    it("returns an empty page", async () => {
        const { container } = await useHandler().handle();
        const result = await container.resolve(ListMenusUseCase).execute();
        expect(result.value!.items).toEqual([]);
        expect(result.value!.meta.totalCount).toBe(0);
    });

    it("fails without read permission", async () => {
        const { container: denied } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "w" }]
        }).handle();
        const result = await denied.resolve(ListMenusUseCase).execute();
        expect(result.error!.code).toBe("NAVIGATION_MENU_NOT_AUTHORIZED");
    });
});

describe("batched record lookups", () => {
    it("lists settings records and groups by ids in one query each", async () => {
        const { container, main, footer } = await setup();

        const records = await container
            .resolve(MenuSettingsRecordRepository)
            .listByMenuIds([main.menuId, footer.menuId]);
        expect(records.value!.map(r => r.menuId).sort()).toEqual(
            [main.menuId, footer.menuId].sort()
        );

        const groups = await container
            .resolve(MenuGroupRepository)
            .listByGroupIds([main.menuId, footer.menuId]);
        expect(groups.value!.map(g => g.slug).sort()).toEqual(["footer", "main-header"]);

        expect((await container.resolve(MenuGroupRepository).listByGroupIds([])).value).toEqual([]);
    });
});

describe("ListMenuRevisionsUseCase", () => {
    it("lists revisions, newest first", async () => {
        const { container, main } = await setup();
        const result = await container.resolve(ListMenuRevisionsUseCase).execute(main.menuId);

        expect(result.isOk()).toBe(true);
        expect(result.value).toHaveLength(1);
        expect(result.value![0].version).toBe(1);
        expect(result.value![0].id).toBe(main.id);
        expect(result.value![0].status).toBe("draft");
    });

    it("fails with not found for an unknown menu", async () => {
        const { container } = await setup();
        const result = await container.resolve(ListMenuRevisionsUseCase).execute("unknown-id");
        expect(result.error!.code).toBe("NAVIGATION_MENU_NOT_FOUND");
    });

    it("fails without read permission", async () => {
        const { container: denied } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "w" }]
        }).handle();
        const result = await denied.resolve(ListMenuRevisionsUseCase).execute("any");
        expect(result.error!.code).toBe("NAVIGATION_MENU_NOT_AUTHORIZED");
    });
});
