import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import type { Container } from "@webiny/di";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { ListEntriesRepository } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { GetLatestRevisionByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import { CreateEntryRevisionFromRepository } from "@webiny/api-headless-cms/features/contentEntry/CreateEntryRevisionFrom/index.js";
import { CreateEntryRevisionFromDataFactory } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { NAVIGATION_MENU_MODEL_ID } from "~/api/domain/constants.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { publishLatest } from "~tests/helpers/menus.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { GetMenuUseCase } from "~/api/features/GetMenu/abstractions/index.js";
import { ListMenusUseCase } from "~/api/features/ListMenus/abstractions/index.js";
import { ListMenuRevisionsUseCase } from "~/api/features/ListMenuRevisions/abstractions/index.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";

const setup = async () => {
    const { container } = await useHandler().handle();
    const create = container.resolve(CreateMenuUseCase);
    const main = (await create.execute({ title: "Main header", slug: "main-header" })).value!.menu;
    const footer = (await create.execute({ title: "Footer", slug: "footer" })).value!.menu;
    const mobile = (await create.execute({ title: "Mobile", slug: "mobile" })).value!.menu;
    return { container, main, footer, mobile };
};

const createDraftRevision = async (container: Container, menuId: string): Promise<void> => {
    const model = (await container.resolve(GetModelRepository).execute(NAVIGATION_MENU_MODEL_ID))
        .value!;
    const latest = (
        await container
            .resolve(GetLatestRevisionByEntryIdRepository)
            .execute<NavigationMenuValues>(model, { id: menuId })
    ).value!;
    const { entry } = (
        await container
            .resolve(CreateEntryRevisionFromDataFactory)
            .create<NavigationMenuValues>(latest.id, model, { values: latest.values }, latest)
    ).value!;
    const created = await container
        .resolve(CreateEntryRevisionFromRepository)
        .execute<NavigationMenuValues>(model, entry);
    expect(created.isOk()).toBe(true);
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
        expect(details.token).toEqual({
            systemStamp: null,
            savedOn: main.savedOn,
            latestRevisionId: `${main.menuId}#0001`,
            publishedRevisionId: null
        });
    });

    it("resolves a revision id and rejects one of another menu", async () => {
        const { container, main, footer } = await setup();
        const get = container.resolve(GetMenuUseCase);

        const own = await get.execute({ menuId: main.menuId, revision: main.id });
        expect(own.isOk()).toBe(true);
        expect(own.value!.menu.id).toBe(main.id);

        const foreign = await get.execute({ menuId: main.menuId, revision: footer.id });
        expect(foreign.isFail()).toBe(true);
        expect(foreign.error!.code).toBe("NavigationMenus/Menu/NotFound");
    });

    it("fails with not found for the published revision when nothing is published", async () => {
        const { container, main } = await setup();
        const result = await container
            .resolve(GetMenuUseCase)
            .execute({ menuId: main.menuId, revision: "published" });

        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotFound");
    });

    it("fails with a persistence error when the settings record is missing", async () => {
        const { container, main } = await setup();
        await container.resolve(MenuSettingsRecordRepository).delete(main.menuId);

        const result = await container.resolve(GetMenuUseCase).execute({ menuId: main.menuId });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/PersistenceError");
    });

    it("fails with not found for an unknown id", async () => {
        const { container } = await setup();
        const result = await container.resolve(GetMenuUseCase).execute({ menuId: "unknown-id" });

        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotFound");
    });

    it("fails without read permission", async () => {
        const { main } = await setup();
        const { container: denied } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "w" }]
        }).handle();

        const result = await denied.resolve(GetMenuUseCase).execute({ menuId: main.menuId });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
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
            expect(item.duplicating).toBe(false);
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
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });
});

describe("batched record lookups", () => {
    it("gets settings records and groups by ids", async () => {
        const { container, main, footer } = await setup();

        const records = await container
            .resolve(MenuSettingsRecordRepository)
            .getMany([main.menuId, footer.menuId]);
        expect(records.value!.map(r => r.menuId).sort()).toEqual(
            [main.menuId, footer.menuId].sort()
        );

        const groups = await container
            .resolve(MenuGroupRepository)
            .getMany([main.menuId, footer.menuId]);
        expect(groups.value!.map(g => g.slug).sort()).toEqual(["footer", "main-header"]);

        expect((await container.resolve(MenuGroupRepository).getMany([])).value).toEqual([]);
    });

    it("reads settings, groups and published revisions by id", async () => {
        const { container } = await useHandler().handle();
        const create = container.resolve(CreateMenuUseCase);
        const main = (await create.execute({ title: "Main header", slug: "main-header" })).value!
            .menu;
        await create.execute({ title: "Footer", slug: "footer" });
        await publishLatest(container, main.menuId);
        const listEntries = vi.spyOn(container.resolve(ListEntriesRepository), "execute");

        const listed = await container.resolve(ListMenusUseCase).execute({ limit: 10 });

        const published = listed.value!.items.map(item => item.publishedRevisionId !== null);
        expect(published.sort()).toEqual([false, true]);
        expect(listEntries).toHaveBeenCalledTimes(1);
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
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotFound");
    });

    it("fails without read permission", async () => {
        const { container: denied } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "w" }]
        }).handle();
        const result = await denied.resolve(ListMenuRevisionsUseCase).execute("any");
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });
});

describe("published revisions", () => {
    it("get reports and resolves the published revision", async () => {
        const { container, main } = await setup();
        await publishLatest(container, main.menuId);
        const get = container.resolve(GetMenuUseCase);

        const latest = await get.execute({ menuId: main.menuId });
        expect(latest.value!.publishedRevisionId).toBe(`${main.menuId}#0001`);
        expect(latest.value!.menu.status).toBe("published");

        const published = await get.execute({ menuId: main.menuId, revision: "published" });
        expect(published.isOk()).toBe(true);
        expect(published.value!.menu.id).toBe(`${main.menuId}#0001`);
        expect(published.value!.publishedRevisionId).toBe(`${main.menuId}#0001`);
    });

    it("list reports published revisions per menu", async () => {
        const { container, main, footer } = await setup();
        await publishLatest(container, main.menuId);

        const { items } = (await container.resolve(ListMenusUseCase).execute({})).value!;
        const published = items.find(item => item.menuId === main.menuId)!;
        const draft = items.find(item => item.menuId === footer.menuId)!;
        expect(published.publishedRevisionId).toBe(`${main.menuId}#0001`);
        expect(published.status).toBe("published");
        expect(draft.publishedRevisionId).toBeNull();
        expect(draft.status).toBe("draft");
    });

    it("shows a newer draft revision next to the published one", async () => {
        const { container, main } = await setup();
        await publishLatest(container, main.menuId);
        await createDraftRevision(container, main.menuId);

        const details = (await container.resolve(GetMenuUseCase).execute({ menuId: main.menuId }))
            .value!;
        expect(details.menu.version).toBe(2);
        expect(details.menu.status).toBe("draft");
        expect(details.publishedRevisionId).toBe(`${main.menuId}#0001`);

        const { items } = (await container.resolve(ListMenusUseCase).execute({})).value!;
        const item = items.find(i => i.menuId === main.menuId)!;
        expect(item.version).toBe(2);
        expect(item.status).toBe("draft");
        expect(item.publishedRevisionId).toBe(`${main.menuId}#0001`);
    });
});
