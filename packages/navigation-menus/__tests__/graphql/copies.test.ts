import { describe, it, expect, beforeEach } from "vitest";
import { useGraphQLHandler } from "~tests/helpers/useGraphQLHandler.js";
import {
    TestLinkNodeType,
    TestPageNodeType,
    resetBuildNodeTypeCalls,
    testPageTranslations
} from "~tests/helpers/buildNodeTypes.js";
import { CREATE_MENU, CREATE_MENU_COPY } from "./menuQueries.js";

const tree = [
    {
        id: "node-aaaaaa",
        type: "testPage",
        title: "About",
        data: { pageId: "page-1" },
        extensions: {},
        children: []
    }
];

describe("Navigation menu copies GraphQL", () => {
    const handler = useGraphQLHandler({
        register: container => {
            container.register(TestLinkNodeType);
            container.register(TestPageNodeType);
        }
    });

    const run = async (query: string, variables?: Record<string, any>) => {
        const [response] = await handler.invoke({ body: { query, variables } });
        return response;
    };

    beforeEach(() => {
        resetBuildNodeTypeCalls();
        testPageTranslations["page-1"] = { de: "page-1-de" };
    });

    it("createMenuCopy clones a menu into a language and refuses a taken one", async () => {
        const created = await run(CREATE_MENU, {
            input: { title: "Main", slug: "main", language: "en", tree }
        });
        const root = created.data.navigationMenus.createMenu.data.menu;

        const copied = await run(CREATE_MENU_COPY, {
            input: { menuId: root.menuId, language: "de", syncMode: "manual" }
        });
        const result = copied.data.navigationMenus.createMenuCopy;
        expect(result.error).toBeNull();
        expect(result.data.menu.language).toBe("de");
        expect(result.data.menu.tree[0].data).toEqual({ pageId: "page-1-de" });
        expect(result.data.menu.tree[0].sourceNodeId).toBe("node-aaaaaa");

        const taken = await run(CREATE_MENU_COPY, {
            input: { menuId: root.menuId, language: "de" }
        });
        const error = taken.data.navigationMenus.createMenuCopy.error;
        expect(error.code).toBe("NAVIGATION_MENU_LANGUAGE_TAKEN");
        expect(error.data).toEqual({ language: "de", menuId: result.data.menu.menuId });
    });
});
