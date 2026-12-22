import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { useGraphQLHandler } from "~tests/helpers/useGraphQLHandler.js";
import { Result } from "@webiny/feature/api";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import type { NavigationMenuBuild } from "~/api/domain/NavigationMenuBuild.js";
import { CREATE_MENU } from "./menuQueries.js";
import { GET_CODE_CHANGES } from "./menuQueries.js";
import { PUBLISH_MENU } from "./menuQueries.js";

interface FedBuilds {
    items: NavigationMenuBuild[];
}

const fedBuilds: FedBuilds = { items: [] };

/** `listPage` returns the builds a test feeds; the storage is not read. */
const FedBuildRepository = MenuBuildRepository.createDecorator({
    decorator: class FedBuildRepositoryDecorator implements MenuBuildRepository.Interface {
        constructor(private readonly decoratee: MenuBuildRepository.Interface) {}
        get(key: Parameters<MenuBuildRepository.Interface["get"]>[0]) {
            return this.decoratee.get(key);
        }
        getMany(keys: Parameters<MenuBuildRepository.Interface["getMany"]>[0]) {
            return this.decoratee.getMany(keys);
        }
        listByGroup(groupId: string) {
            return this.decoratee.listByGroup(groupId);
        }
        listBySlug(slug: string) {
            return this.decoratee.listBySlug(slug);
        }
        async listPage() {
            return Result.ok({ items: fedBuilds.items });
        }
        save(build: Parameters<MenuBuildRepository.Interface["save"]>[0]) {
            return this.decoratee.save(build);
        }
        deleteMany(keys: Parameters<MenuBuildRepository.Interface["deleteMany"]>[0]) {
            return this.decoratee.deleteMany(keys);
        }
    },
    dependencies: []
});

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
                    stopReason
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

    const run = async (query: string, variables?: Record<string, unknown>, h = handler) => {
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
            stopReason: null,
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
        expect(status.data.navigationMenus.getMenuBuildStatus.data.stopReason).toBe("interrupted");
    });

    it("stops a menu build", async () => {
        const menuId = await createMenu("build-stop");
        await run(REBUILD_MENU, { menuId });
        const response = await run(STOP_MENU_BUILD, { menuId });
        expect(response.data.navigationMenus.stopMenuBuild).toEqual({ data: true, error: null });
        const status = await run(GET_MENU_BUILD_STATUS, { menuId });
        expect(status.data.navigationMenus.getMenuBuildStatus.data.stopReason).toBe("stopped");
    });

    it("rebuilds all menus", async () => {
        const response = await run(REBUILD_ALL_MENUS);
        expect(response.data.navigationMenus.rebuildAllMenus).toEqual({ data: true, error: null });
    });

    it("returns NavigationMenus/Menu/NotAuthorized without menu read permission", async () => {
        const menuId = await createMenu("build-denied");
        const denied = useGraphQLHandler({
            permissions: [{ name: "navigationMenus.settings", rwd: "rwd" }]
        });
        const response = await run(GET_MENU_BUILD_STATUS, { menuId }, denied);
        expect(response.data.navigationMenus.getMenuBuildStatus.error.code).toBe(
            "NavigationMenus/Menu/NotAuthorized"
        );
    });

    it("reads the code change status", async () => {
        const fed = useGraphQLHandler({
            register: container => {
                container.registerDecorator(FedBuildRepository);
            }
        });
        const created = await run(
            CREATE_MENU,
            { input: { title: "Menu", slug: "code-changes", tree: [] } },
            fed
        );
        const { menu, token } = created.data.navigationMenus.createMenu.data;
        const published = await run(PUBLISH_MENU, { revisionId: menu.id, token }, fed);
        expect(published.data.navigationMenus.publishMenu.error).toBeNull();
        fedBuilds.items = [
            {
                slug: "code-changes",
                menuId: menu.menuId,
                groupId: menu.menuId,
                fingerprint: {
                    nodeTypes: {},
                    nodeFields: "old",
                    settings: "old",
                    contributions: {}
                },
                resolvedNodes: [],
                nodeIssues: {},
                generatedWatchIds: [],
                targetTitles: "{}",
                builtAt: new Date().toISOString()
            }
        ];
        try {
            const response = await run(GET_CODE_CHANGES, undefined, fed);
            const result = response.data.navigationMenus.getCodeChanges;
            expect(result.error).toBeNull();
            expect(result.data).toEqual({
                builtMenus: 1,
                outdatedMenus: 1,
                changes: [
                    { part: "nodeFields", names: [] },
                    { part: "settings", names: [] }
                ],
                truncated: false
            });
        } finally {
            fedBuilds.items = [];
        }
    });

    it("reads an empty code change status", async () => {
        const response = await run(GET_CODE_CHANGES);
        expect(response.data.navigationMenus.getCodeChanges).toEqual({
            data: { builtMenus: 0, outdatedMenus: 0, changes: [], truncated: false },
            error: null
        });
    });

    it("returns NavigationMenus/Menu/NotAuthorized for the code changes without settings read", async () => {
        const denied = useGraphQLHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "rwd" }]
        });
        const response = await run(GET_CODE_CHANGES, undefined, denied);
        expect(response.data.navigationMenus.getCodeChanges.error.code).toBe(
            "NavigationMenus/Menu/NotAuthorized"
        );
    });
});
