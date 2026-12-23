import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { Container } from "@webiny/di";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { ListEntriesRepository } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { CmsWhereMapper } from "@webiny/api-headless-cms/features/whereMapper/abstractions.js";
import { CmsSortMapper } from "@webiny/api-headless-cms/features/sortMapper/abstractions.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { NavigationMenuAfterCreateEventHandler } from "~/api/features/CreateMenu/abstractions/index.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { NavigationMenuTransformer } from "~/api/features/Transformers/NavigationMenuTransformer/abstractions.js";
import { GetLatestRevisionByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import { StoredMenuReader } from "~/api/domain/StoredMenuReader.js";
import { NAVIGATION_MENU_MODEL_ID } from "~/api/domain/constants.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

const tree: NavigationMenuNode[] = [
    {
        id: "node-aaaaaa",
        type: "group",
        title: "Products",
        data: {},
        extensions: {},
        children: [
            {
                id: "node-bbbbbb",
                type: "external",
                title: "Docs",
                data: { url: "https://webiny.com" },
                extensions: {},
                children: []
            }
        ]
    }
];

const input = { title: "Main header", slug: "main-header", tree };

const countMenus = async (container: Container): Promise<number> => {
    const model = (await container.resolve(GetModelRepository).execute(NAVIGATION_MENU_MODEL_ID))
        .value!;
    const where = container.resolve(CmsWhereMapper).map({ fields: model.fields, input: {} });
    const sort = container.resolve(CmsSortMapper).map({ fields: model.fields, input: undefined });
    const result = await container
        .resolve(ListEntriesRepository)
        .execute<NavigationMenuValues>(model, {
            where: { ...where, latest: true },
            sort,
            limit: 50
        });
    return result.value!.entries.length;
};

describe("CreateMenuUseCase", () => {
    it("creates a menu, its group record and its settings record", async () => {
        const { container } = await useHandler().handle();
        const create = container.resolve(CreateMenuUseCase);

        const result = await create.execute(input);
        expect(result.isOk()).toBe(true);
        const menu = result.value!.menu;
        expect(menu.status).toBe("draft");
        expect(menu.version).toBe(1);
        expect(menu.tree).toEqual(tree);
        expect(menu.menuId).toMatch(/^[a-zA-Z0-9-]+$/);

        const groups = container.resolve(MenuGroupRepository);
        const group = await groups.get(menu.menuId);
        expect(group.isOk()).toBe(true);
        expect(group.value).toEqual({
            groupId: menu.menuId,
            rootMenuId: menu.menuId,
            slug: "main-header",
            duplicating: false,
            duplicateOf: undefined,
            duplicateTaskId: undefined
        });

        const settings = container.resolve(MenuSettingsRecordRepository);
        const record = await settings.get(menu.menuId);
        expect(record.isOk()).toBe(true);
        expect(record.value).toMatchObject({ menuId: menu.menuId, groupId: menu.menuId });

        // The three records must not overwrite each other.
        const model = (
            await container.resolve(GetModelRepository).execute(NAVIGATION_MENU_MODEL_ID)
        ).value!;
        const entry = await container
            .resolve(GetLatestRevisionByEntryIdRepository)
            .execute<NavigationMenuValues>(model, { id: menu.menuId });
        const stored = container.resolve(NavigationMenuTransformer).toStoredMenu(entry.value!);
        const reread: NavigationMenu = StoredMenuReader.toMenu(stored).value!;
        expect(reread.title).toBe("Main header");
        expect(reread.tree).toEqual(tree);
    });

    it("finds a group by slug, updates its slug and deletes it", async () => {
        const { container } = await useHandler().handle();
        const menu = (await container.resolve(CreateMenuUseCase).execute(input)).value!.menu;
        const groups = container.resolve(MenuGroupRepository);

        const found = await groups.findBySlug("main-header");
        expect(found.value).toMatchObject({ groupId: menu.menuId });

        const updated = await groups.update(menu.menuId, { slug: "primary-header" });
        expect(updated.isOk()).toBe(true);
        expect((await groups.get(menu.menuId)).value!.slug).toBe("primary-header");
        expect((await groups.findBySlug("main-header")).value).toBeNull();

        expect((await groups.delete(menu.menuId)).isOk()).toBe(true);
        const afterDelete = await groups.get(menu.menuId);
        expect(afterDelete.isOk()).toBe(true);
        expect(afterDelete.value).toBeNull();
    });

    it("lists, updates and deletes settings records", async () => {
        const { container } = await useHandler().handle();
        const menu = (await container.resolve(CreateMenuUseCase).execute(input)).value!.menu;
        const settings = container.resolve(MenuSettingsRecordRepository);

        const listed = await settings.listByGroup(menu.menuId);
        expect(listed.value!.map(item => item.menuId)).toEqual([menu.menuId]);

        const withSource = await settings.update(menu.menuId, {
            source: "some-source",
            syncMode: "draft"
        });
        expect(withSource.isOk()).toBe(true);
        const afterSource = (await settings.get(menu.menuId)).value!;
        expect(afterSource.source).toBe("some-source");
        expect(afterSource.syncMode).toBe("draft");

        await settings.update(menu.menuId, { source: null });
        const cleared = (await settings.get(menu.menuId)).value!;
        expect(cleared.source).toBeUndefined();
        expect(cleared.syncMode).toBe("draft");

        expect((await settings.delete(menu.menuId)).isOk()).toBe(true);
        expect((await settings.get(menu.menuId)).value).toBeNull();
    });

    it("rejects a taken slug and leaves no second menu behind", async () => {
        const { container } = await useHandler().handle();
        const create = container.resolve(CreateMenuUseCase);

        expect((await create.execute(input)).isOk()).toBe(true);
        const second = await create.execute({ ...input, title: "Other" });
        expect(second.isFail()).toBe(true);
        expect(second.error!.code).toBe("NavigationMenus/MenuGroup/SlugTaken");
        expect(await countMenus(container)).toBe(1);
    });

    it("rejects an invalid slug", async () => {
        const { container } = await useHandler().handle();
        const result = await container
            .resolve(CreateMenuUseCase)
            .execute({ ...input, slug: "Main Header" });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/ValidationError");
    });

    it("rejects an invalid tree", async () => {
        const { container } = await useHandler().handle();
        const result = await container.resolve(CreateMenuUseCase).execute({
            ...input,
            tree: [
                {
                    id: "node-cccccc",
                    type: "external",
                    title: "No url",
                    data: {},
                    extensions: {},
                    children: []
                }
            ]
        });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/ValidationError");
        const error = result.error as NavigationMenuValidationError;
        expect(error.data.issues[0].code).toBe("invalidData");
        expect(await countMenus(container)).toBe(0);
    });

    it("rejects without the create permission", async () => {
        const { container } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "r" }]
        }).handle();
        const result = await container.resolve(CreateMenuUseCase).execute(input);
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });

    it("publishes the after create event once", async () => {
        const received: NavigationMenu[] = [];
        class TestHandlerImpl implements NavigationMenuAfterCreateEventHandler.Interface {
            async handle(event: NavigationMenuAfterCreateEventHandler.Event) {
                received.push(event.payload.menu);
            }
        }
        const TestHandler = NavigationMenuAfterCreateEventHandler.createImplementation({
            implementation: TestHandlerImpl,
            dependencies: []
        });
        const { container } = await useHandler({
            register: c => c.register(TestHandler)
        }).handle();

        const menu = (await container.resolve(CreateMenuUseCase).execute(input)).value!.menu;
        expect(received).toHaveLength(1);
        expect(received[0].menuId).toBe(menu.menuId);
    });
});
