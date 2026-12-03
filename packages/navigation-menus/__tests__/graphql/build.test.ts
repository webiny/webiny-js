import { describe, it, expect } from "vitest";
import { useGraphQLHandler } from "~tests/helpers/useGraphQLHandler.js";
import { CREATE_MENU } from "./menuQueries.js";

const ERROR_FIELDS = /* GraphQL */ `
    error {
        code
        message
        data
    }
`;

const GET_MENU_BUILD_STATUS = /* GraphQL */ `
    query GetMenuBuildStatus($menuId: ID!) {
        navigationMenus {
            getMenuBuildStatus(menuId: $menuId) {
                data {
                    building
                    outdated
                    slugConflict
                    languages {
                        menuId
                        language
                        builtAt
                        error {
                            message
                            at
                        }
                    }
                    nodeIssues
                    codeChanges {
                        part
                        names
                    }
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

const REBUILD_MENU = /* GraphQL */ `
    mutation RebuildMenu($menuId: ID!) {
        navigationMenus {
            rebuildMenu(menuId: $menuId) {
                data
                ${ERROR_FIELDS}
            }
        }
    }
`;

const STOP_MENU_BUILD = /* GraphQL */ `
    mutation StopMenuBuild($menuId: ID!) {
        navigationMenus {
            stopMenuBuild(menuId: $menuId) {
                data
                ${ERROR_FIELDS}
            }
        }
    }
`;

const REBUILD_ALL_MENUS = /* GraphQL */ `
    mutation RebuildAllMenus {
        navigationMenus {
            rebuildAllMenus {
                data
                ${ERROR_FIELDS}
            }
        }
    }
`;

describe("Navigation menu build GraphQL", () => {
    const handler = useGraphQLHandler();

    const run = async (query: string, variables?: Record<string, any>, h = handler) => {
        const [response] = await h.invoke({ body: { query, variables } });
        return response;
    };

    const createMenu = async (slug: string): Promise<string> => {
        const response = await run(CREATE_MENU, {
            input: { title: `Menu ${slug}`, slug, tree: [] }
        });
        return response.data.navigationMenus.createMenu.data.menu.menuId;
    };

    it("reads the build status", async () => {
        const menuId = await createMenu("build-status");
        const response = await run(GET_MENU_BUILD_STATUS, { menuId });
        const result = response.data.navigationMenus.getMenuBuildStatus;
        expect(result.error).toBeNull();
        expect(result.data).toEqual({
            building: false,
            outdated: false,
            slugConflict: false,
            languages: [{ menuId, language: null, builtAt: null, error: null }],
            nodeIssues: {},
            codeChanges: []
        });
    });

    it("rebuilds a menu, which then reads as outdated", async () => {
        const menuId = await createMenu("build-rebuild");
        const response = await run(REBUILD_MENU, { menuId });
        expect(response.data.navigationMenus.rebuildMenu).toEqual({ data: true, error: null });
        const status = await run(GET_MENU_BUILD_STATUS, { menuId });
        expect(status.data.navigationMenus.getMenuBuildStatus.data.outdated).toBe(true);
    });

    it("stops a menu build", async () => {
        const menuId = await createMenu("build-stop");
        await run(REBUILD_MENU, { menuId });
        const response = await run(STOP_MENU_BUILD, { menuId });
        expect(response.data.navigationMenus.stopMenuBuild).toEqual({ data: true, error: null });
    });

    it("rebuilds all menus", async () => {
        const response = await run(REBUILD_ALL_MENUS);
        expect(response.data.navigationMenus.rebuildAllMenus).toEqual({ data: true, error: null });
    });

    it("returns NAVIGATION_MENU_NOT_AUTHORIZED without menu read permission", async () => {
        const menuId = await createMenu("build-denied");
        const denied = useGraphQLHandler({
            permissions: [{ name: "navigationMenus.settings", rwd: "rwd" }]
        });
        const response = await run(GET_MENU_BUILD_STATUS, { menuId }, denied);
        expect(response.data.navigationMenus.getMenuBuildStatus.error.code).toBe(
            "NAVIGATION_MENU_NOT_AUTHORIZED"
        );
    });
});
