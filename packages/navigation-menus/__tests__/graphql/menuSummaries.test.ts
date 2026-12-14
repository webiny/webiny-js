import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { useGraphQLHandler } from "~tests/helpers/useGraphQLHandler.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestPageNodeType } from "~tests/helpers/buildNodeTypes.js";
import { resetBuildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { CREATE_MENU } from "./menuQueries.js";
import { CREATE_MENU_COPY } from "./menuQueries.js";
import { DUPLICATE_MENU_GROUP } from "./menuQueries.js";
import { LIST_MENU_SUMMARIES } from "./menuQueries.js";

const tree = [
    {
        id: "node-aaaaaa",
        type: "testLink",
        title: "Home",
        data: { url: "/home", ref: "node-aaaaaa" },
        extensions: {},
        children: []
    }
];

interface MenuIdRow {
    menuId: string;
}

describe("Navigation menu summaries GraphQL", () => {
    const handler = useGraphQLHandler({
        register: container => {
            container.register(TestLinkNodeType);
            container.register(TestPageNodeType);
        }
    });

    const run = async (query: string, variables?: Record<string, unknown>, target = handler) => {
        const [response] = await target.invoke({ body: { query, variables } });
        return response;
    };

    beforeEach(() => {
        resetBuildNodeTypeCalls();
    });

    it("lists a root and its copy as summaries", async () => {
        const created = await run(CREATE_MENU, {
            input: { title: "Main", slug: "main", language: "en", tree }
        });
        const rootId = created.data.navigationMenus.createMenu.data.menu.menuId;
        const copied = await run(CREATE_MENU_COPY, {
            input: { menuId: rootId, language: "de", syncMode: "manual" }
        });
        const copyId = copied.data.navigationMenus.createMenuCopy.data.menu.menuId;

        const response = await run(LIST_MENU_SUMMARIES);
        const { data, error } = response.data.navigationMenus.listMenuSummaries;
        expect(error).toBeNull();
        expect(data.truncated).toBe(false);
        expect(data.items).toHaveLength(2);

        const root = data.items.find((item: MenuIdRow) => item.menuId === rootId);
        const copy = data.items.find((item: MenuIdRow) => item.menuId === copyId);
        expect(root).toMatchObject({
            title: "Main",
            language: "en",
            status: "draft",
            isRoot: true,
            slug: "main",
            groupId: rootId,
            rootMenuId: rootId,
            copyCount: 1,
            duplicating: false,
            duplicate: null,
            modifiedBySync: false,
            changesPending: false,
            slugConflict: false,
            build: { builtAt: null, failedLanguages: 0, languages: 2 },
            issues: { broken: 0, urlNotBuilt: 0, unknownType: 0, queryInvalid: 0 },
            translation: null,
            syncError: null,
            needsAttention: false
        });
        expect(root.savedBy).toHaveProperty("id");
        expect(copy).toMatchObject({
            title: "Main",
            language: "de",
            isRoot: false,
            rootMenuId: rootId,
            copyCount: 0,
            syncMode: "manual"
        });
        expect(copy.translation).toEqual({
            nodes: 1,
            translated: expect.any(Number),
            needsTranslation: expect.any(Number),
            missingTranslation: expect.any(Number)
        });
    });

    it("reports a duplicating group with a stopped duplicate task as not running", async () => {
        const created = await run(CREATE_MENU, {
            input: { title: "Main", slug: "main", language: "en", tree }
        });
        const rootId = created.data.navigationMenus.createMenu.data.menu.menuId;
        const duplicated = await run(DUPLICATE_MENU_GROUP, {
            menuId: rootId,
            slug: "main-two",
            title: "Main two"
        });
        const groupId = duplicated.data.navigationMenus.duplicateMenuGroup.data.groupId;

        const response = await run(LIST_MENU_SUMMARIES);
        const { items } = response.data.navigationMenus.listMenuSummaries.data;
        const row = items.find((item: MenuIdRow) => item.menuId === groupId);
        expect(row).toMatchObject({
            duplicating: true,
            duplicate: { created: 1, total: 1, running: false }
        });
    });

    it("returns NavigationMenus/Menu/NotAuthorized without menu read permission", async () => {
        const denied = useGraphQLHandler({
            permissions: [{ name: "navigationMenus.settings", rwd: "rwd" }]
        });
        const response = await run(LIST_MENU_SUMMARIES, undefined, denied);
        expect(response.data.navigationMenus.listMenuSummaries).toEqual({
            data: null,
            error: expect.objectContaining({ code: "NavigationMenus/Menu/NotAuthorized" })
        });
    });
});
