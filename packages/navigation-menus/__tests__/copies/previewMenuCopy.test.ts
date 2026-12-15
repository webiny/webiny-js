import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestPageNodeType } from "~tests/helpers/buildNodeTypes.js";
import { resetBuildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { testPageTranslations } from "~tests/helpers/buildNodeTypes.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { PreviewMenuCopyUseCase } from "~/api/features/PreviewMenuCopy/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import { ListMenusUseCase } from "~/api/features/ListMenus/abstractions/index.js";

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
            },
            {
                id: "node-dddddd",
                type: "testPage",
                title: "Contact",
                data: { pageId: "page-2" },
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

const setup = async () => {
    const { container } = await useHandler({
        register: c => {
            c.register(TestLinkNodeType);
            c.register(TestPageNodeType);
        }
    }).handle();
    const root = (
        await container
            .resolve(CreateMenuUseCase)
            .execute({ title: "Main", slug: "main", language: "en", tree })
    ).value!.menu;
    return { container, root };
};

describe("PreviewMenuCopyUseCase", () => {
    beforeEach(() => {
        resetBuildNodeTypeCalls();
        testPageTranslations["page-1"] = { de: "page-1-de" };
    });

    it("counts the nodes of the clone without writing anything", async () => {
        const { container, root } = await setup();
        const before = (await container.resolve(ListMenusUseCase).execute({})).value!.items.length;

        const result = await container
            .resolve(PreviewMenuCopyUseCase)
            .execute({ menuId: root.menuId, language: "de" });
        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual({
            nodes: 4,
            mapped: 2,
            missingTranslation: 1,
            needsTranslation: 4,
            translated: 0,
            languageTaken: false
        });

        const after = (await container.resolve(ListMenusUseCase).execute({})).value!.items.length;
        expect(after).toBe(before);
        const records = await container
            .resolve(MenuSettingsRecordRepository)
            .listByGroup(root.menuId);
        expect(records.value!.map(record => record.menuId)).toEqual([root.menuId]);
    });

    it("reports a language that is already taken", async () => {
        const { container, root } = await setup();
        const result = await container
            .resolve(PreviewMenuCopyUseCase)
            .execute({ menuId: root.menuId, language: "en" });
        expect(result.isOk()).toBe(true);
        expect(result.value!.languageTaken).toBe(true);
    });

    it("fails for an unknown menu", async () => {
        const { container } = await setup();
        const result = await container
            .resolve(PreviewMenuCopyUseCase)
            .execute({ menuId: "nope", language: "de" });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotFound");
    });
});
