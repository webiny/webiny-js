import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { Result } from "@webiny/feature/api";
import type { Container } from "@webiny/di";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { ListEntriesRepository } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { CmsWhereMapper } from "@webiny/api-headless-cms/features/whereMapper/abstractions.js";
import { CmsSortMapper } from "@webiny/api-headless-cms/features/sortMapper/abstractions.js";
import { NAVIGATION_MENU_MODEL_ID } from "~/api/domain/constants.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestPageNodeType } from "~tests/helpers/buildNodeTypes.js";
import { buildMapToLanguageFailure } from "~tests/helpers/buildNodeTypes.js";
import { resetBuildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { testPageTranslations } from "~tests/helpers/buildNodeTypes.js";
import { getLatestEntry } from "~tests/helpers/menus.js";
import { publishLatest } from "~tests/helpers/menus.js";
import { NoopTaskService } from "~/testing/index.js";
import type { BuildGroupTaskInput } from "~/api/features/BuildGroupTask/types.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { NavigationMenuAfterCreateEventHandler } from "~/api/features/CreateMenu/abstractions/index.js";
import { CreateMenuCopyUseCase } from "~/api/features/CreateMenuCopy/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { GroupRequestRepository } from "~/api/features/GroupRequests/abstractions.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { UpdateMenuUseCase } from "~/api/features/UpdateMenu/abstractions/index.js";
import { tokenOf } from "~tests/helpers/menus.js";
import { MenuTreeHash } from "~/api/domain/MenuTreeHash.js";
import { MenuTree } from "~/api/domain/MenuTree.js";
import type { NavigationMenuSettingsRecord } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuSettingsStorageInput } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuLanguageTakenError } from "~/api/domain/errors.js";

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
                type: "testPage",
                title: "About",
                data: { pageId: "page-1" },
                extensions: {},
                children: []
            }
        ]
    },
    {
        id: "node-cccccc",
        type: "testLink",
        title: "",
        data: { url: "/x", ref: "r1" },
        extensions: {},
        children: []
    }
];

/** Simulated index lag: the group list hides these menu ids. */
interface ListLag {
    hidden: string[];
}

const listLag: ListLag = { hidden: [] };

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
        return Result.ok(result.value.filter(item => !listLag.hidden.includes(item.menuId)));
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
    update(menuId: string, patch: NavigationMenuSettingsStorageInput) {
        return this.decoratee.update(menuId, patch);
    }
    delete(menuId: string) {
        return this.decoratee.delete(menuId);
    }
}

const LaggingMenuSettingsRecordRepository = MenuSettingsRecordRepository.createDecorator({
    decorator: LaggingMenuSettingsRecords,
    dependencies: []
});

const countLatestMenus = async (container: Container): Promise<number> => {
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

const setup = async (lagging = false) => {
    listLag.hidden = [];
    const created: NavigationMenu[] = [];
    class RecordingAfterCreateHandler implements NavigationMenuAfterCreateEventHandler.Interface {
        async handle(event: NavigationMenuAfterCreateEventHandler.Event) {
            created.push(event.payload.menu);
        }
    }
    const AfterCreateHandler = NavigationMenuAfterCreateEventHandler.createImplementation({
        implementation: RecordingAfterCreateHandler,
        dependencies: []
    });
    const { container } = await useHandler({
        register: c => {
            c.register(TestLinkNodeType);
            c.register(TestPageNodeType);
            c.register(AfterCreateHandler);
            if (lagging) {
                c.registerDecorator(LaggingMenuSettingsRecordRepository);
            }
        }
    }).handle();
    const root = (
        await container
            .resolve(CreateMenuUseCase)
            .execute({ title: "Main", slug: "main", language: "en", tree })
    ).value!.menu;
    return {
        container: container as Container,
        root,
        created,
        tasks: container.resolve(TaskService) as unknown as NoopTaskService
    };
};

describe("CreateMenuCopyUseCase", () => {
    beforeEach(() => {
        resetBuildNodeTypeCalls();
        testPageTranslations["page-1"] = { de: "page-1-de" };
    });

    it("clones the root into a language of its group", async () => {
        const { container, root, created, tasks } = await setup();
        const result = await container
            .resolve(CreateMenuCopyUseCase)
            .execute({ menuId: root.menuId, language: " de " });
        expect(result.isOk()).toBe(true);
        const copy = result.value!.menu;
        expect(copy.menuId).not.toBe(root.menuId);
        expect(copy.title).toBe("Main");
        expect(copy.language).toBe("de");
        expect(copy.status).toBe("draft");

        const nodes = [copy.tree[0], copy.tree[0].children[0], copy.tree[1]];
        for (const node of nodes) {
            expect(node.sourceNodeId).toBe(node.id);
        }
        expect(copy.tree[0].children[0].data).toEqual({ pageId: "page-1-de" });
        expect(copy.tree[0].children[0].needsTranslation).toBe(true);
        expect(copy.tree[1].data).toEqual({ url: "/x", ref: "r1" });

        const record = (await container.resolve(MenuSettingsRecordRepository).get(copy.menuId))
            .value!;
        expect(record.groupId).toBe(root.menuId);
        expect(record.source).toBe(root.menuId);
        expect(record.syncMode).toBe("publishWhenTranslated");
        expect(record.clonedSourceHash).toBe(
            MenuTreeHash.from(MenuTree.toSourceTree(tree)).toString()
        );
        expect(record.adoptRequestedAt).toBeTruthy();
        expect(record.editorWatchIds).toEqual(["testPage:page-1-de", "testLink:r1"]);

        expect(created.map(menu => menu.menuId)).toContain(copy.menuId);
        expect(tasks.triggered).toHaveLength(1);
        const input = tasks.triggered[0].input as BuildGroupTaskInput;
        expect(input.groupKey).toBe(root.menuId);
        const request = (await container.resolve(GroupRequestRepository).get(root.menuId)).value!;
        expect(Object.keys(request.touchedMenuIds)).toContain(copy.menuId);
    });

    it("sets no adopt request for a non publishing mode and keeps the given mode", async () => {
        const { container, root } = await setup();
        const result = await container
            .resolve(CreateMenuCopyUseCase)
            .execute({ menuId: root.menuId, language: "de", syncMode: "draft" });
        const record = (
            await container.resolve(MenuSettingsRecordRepository).get(result.value!.menu.menuId)
        ).value!;
        expect(record.syncMode).toBe("draft");
        expect(record.adoptRequestedAt).toBeUndefined();
    });

    it("clones the root when the given menu is a copy", async () => {
        const { container, root } = await setup();
        const create = container.resolve(CreateMenuCopyUseCase);
        const de = (await create.execute({ menuId: root.menuId, language: "de" })).value!.menu;
        const fr = await create.execute({ menuId: de.menuId, language: "fr" });
        expect(fr.isOk()).toBe(true);
        const record = (
            await container.resolve(MenuSettingsRecordRepository).get(fr.value!.menu.menuId)
        ).value!;
        expect(record.source).toBe(root.menuId);
        expect(record.groupId).toBe(root.menuId);
    });

    it("refuses a language the group already has", async () => {
        const { container, root } = await setup();
        const create = container.resolve(CreateMenuCopyUseCase);
        const de = (await create.execute({ menuId: root.menuId, language: "de" })).value!.menu;
        const again = await create.execute({ menuId: root.menuId, language: "de" });
        expect(again.isFail()).toBe(true);
        expect(again.error!.code).toBe("NavigationMenus/Menu/LanguageTaken");
        const takenError = again.error as NavigationMenuLanguageTakenError;
        expect(takenError.data).toEqual({ language: "de", menuId: de.menuId });
    });

    it("refuses a language held by a copy the group list does not show yet", async () => {
        const { container, root } = await setup(true);
        const create = container.resolve(CreateMenuCopyUseCase);
        const de = (await create.execute({ menuId: root.menuId, language: "de" })).value!.menu;
        listLag.hidden = [de.menuId];
        const again = await create.execute({ menuId: root.menuId, language: "de" });
        expect(again.isFail()).toBe(true);
        expect(again.error!.code).toBe("NavigationMenus/Menu/LanguageTaken");
    });

    it("refuses a duplicating group and writes no menu and no record", async () => {
        const { container, root, created, tasks } = await setup();
        await container.resolve(MenuGroupRepository).update(root.menuId, { duplicating: true });
        const records = container.resolve(MenuSettingsRecordRepository);
        const before = tasks.triggered.length;

        const result = await container
            .resolve(CreateMenuCopyUseCase)
            .execute({ menuId: root.menuId, language: "de", syncMode: "manual" });

        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/Duplicating");
        expect(result.error!.message).toBe(
            `Navigation menu group "${root.menuId}" is being duplicated.`
        );
        expect((await records.listByGroup(root.menuId)).value!).toHaveLength(1);
        expect(await countLatestMenus(container)).toBe(1);
        expect(created.map(menu => menu.menuId)).toEqual([root.menuId]);
        expect(tasks.triggered.length).toBe(before);
    });

    it("refuses the language of the root", async () => {
        const { container, root } = await setup();
        const result = await container
            .resolve(CreateMenuCopyUseCase)
            .execute({ menuId: root.menuId, language: "en" });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/LanguageTaken");
        const takenError = result.error as NavigationMenuLanguageTakenError;
        expect(takenError.data.menuId).toBe(root.menuId);
    });

    it("rejects an empty language and an unknown menu", async () => {
        const { container, root } = await setup();
        const create = container.resolve(CreateMenuCopyUseCase);
        const empty = await create.execute({ menuId: root.menuId, language: "  " });
        expect(empty.isFail()).toBe(true);
        expect(empty.error!.code).toBe("NavigationMenus/Menu/ValidationError");
        const unknown = await create.execute({ menuId: "missing-menu", language: "de" });
        expect(unknown.isFail()).toBe(true);
        expect(unknown.error!.code).toBe("NavigationMenus/Menu/NotFound");
    });

    it("clones the latest revision of an unpublished root", async () => {
        const { container, root } = await setup();
        const update = await container.resolve(UpdateMenuUseCase).execute({
            menuId: root.menuId,
            token: await tokenOf(container, root.menuId),
            tree: [tree[1]]
        });
        expect(update.isOk()).toBe(true);
        const result = await container
            .resolve(CreateMenuCopyUseCase)
            .execute({ menuId: root.menuId, language: "de" });
        expect(result.isOk()).toBe(true);
        expect(result.value!.menu.tree.map(node => node.id)).toEqual(["node-cccccc"]);
    });

    it("returns a mapper failure and writes no menu and no record", async () => {
        const { container, root } = await setup();
        const records = container.resolve(MenuSettingsRecordRepository);
        const before = (await records.listByGroup(root.menuId)).value!.length;
        buildMapToLanguageFailure.enabled = true;
        const result = await container
            .resolve(CreateMenuCopyUseCase)
            .execute({ menuId: root.menuId, language: "de" });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/PersistenceError");
        expect((await records.listByGroup(root.menuId)).value!).toHaveLength(before);
        expect(await countLatestMenus(container)).toBe(1);
    });

    it("clones the published revision of a published root", async () => {
        const { container, root } = await setup();
        const create = container.resolve(CreateMenuCopyUseCase);

        await publishLatest(container, root.menuId);
        const update = await container.resolve(UpdateMenuUseCase).execute({
            menuId: root.menuId,
            token: await tokenOf(container, root.menuId),
            tree: [tree[1]]
        });
        expect(update.isOk()).toBe(true);
        const { latest } = await getLatestEntry(container, root.menuId);
        expect(latest.version).toBeGreaterThan(1);

        const second = await create.execute({ menuId: root.menuId, language: "fr" });
        expect(second.value!.menu.tree).toHaveLength(2);
    });

    it("does not copy the menu settings of the root", async () => {
        const { container, root } = await setup();
        await container.resolve(UpdateMenuUseCase).execute({
            menuId: root.menuId,
            token: await tokenOf(container, root.menuId),
            settings: { "test.template": "x" }
        });
        const result = await container
            .resolve(CreateMenuCopyUseCase)
            .execute({ menuId: root.menuId, language: "de" });
        expect(result.value!.menu.settings).toEqual({});
    });

    it("succeeds when the build trigger fails", async () => {
        const { container, root, tasks } = await setup();
        tasks.nextFailure = new Error("queue down");
        const result = await container
            .resolve(CreateMenuCopyUseCase)
            .execute({ menuId: root.menuId, language: "de" });
        expect(result.isOk()).toBe(true);
        expect(tasks.triggered).toHaveLength(0);
    });
});
