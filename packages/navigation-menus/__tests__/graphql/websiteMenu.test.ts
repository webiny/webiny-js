import { describe, it, expect } from "vitest";
import type { Container } from "@webiny/di";
import {
    IdentityContext,
    AnonymousIdentity
} from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { useGraphQLHandler } from "~tests/helpers/useGraphQLHandler.js";
import type { UseGraphQLHandlerParams } from "~tests/helpers/useGraphQLHandler.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { createCopy, publishLatest } from "~tests/helpers/menus.js";
import { runBuildTask, NoopTaskService } from "~/testing/index.js";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { NavigationMenuNodeExtension } from "~/exports/api/navigation-menus.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions.js";
import { GetWebsiteMenuUseCase } from "~/api/features/GetWebsiteMenu/abstractions.js";
import type { BuildGroupTaskInput } from "~/api/features/BuildGroupTask/types.js";

class BuildFieldsImpl implements NavigationMenuNodeExtension.Interface {
    public execute(fields: NavigationMenuNodeExtension.Fields) {
        fields.add("icon", f => f.type("text").label("Icon"));
        fields.add("removedField", f => f.type("text").label("Removed"));
    }
}
const BuildFields = NavigationMenuNodeExtension.createImplementation({
    implementation: BuildFieldsImpl,
    dependencies: []
});

class QueryFieldsImpl implements NavigationMenuNodeExtension.Interface {
    public execute(fields: NavigationMenuNodeExtension.Fields) {
        fields.add("icon", f => f.type("text").label("Icon"));
        fields.add("weight", f => f.type("number").label("Weight"));
        fields.add("featured", f => f.type("boolean").label("Featured"));
    }
}
const QueryFields = NavigationMenuNodeExtension.createImplementation({
    implementation: QueryFieldsImpl,
    dependencies: []
});

/** The same field ids as `QueryFields`, with other types. */
class ChangedTypeFieldsImpl implements NavigationMenuNodeExtension.Interface {
    public execute(fields: NavigationMenuNodeExtension.Fields) {
        fields.add("icon", f => f.type("number").label("Icon"));
        fields.add("weight", f => f.type("text").label("Weight"));
        fields.add("featured", f => f.type("text").label("Featured"));
    }
}
const ChangedTypeFields = NavigationMenuNodeExtension.createImplementation({
    implementation: ChangedTypeFieldsImpl,
    dependencies: []
});

const link = (
    id: string,
    children: NavigationMenuNode[] = [],
    extensions: Record<string, unknown> = {}
): NavigationMenuNode => ({
    id,
    type: "testLink",
    title: id,
    data: { url: `/${id}` },
    extensions,
    children
});

const GET_NAVIGATION_MENU = /* GraphQL */ `
    query GetNavigationMenu($slug: String!, $language: String) {
        navigationMenus {
            getNavigationMenu(slug: $slug, language: $language) {
                data {
                    slug
                    language
                    nodes {
                        id
                        parentId
                        type
                        title
                        url
                        path
                        generated
                    }
                }
                error {
                    code
                }
            }
        }
    }
`;

const GET_NAVIGATION_MENU_EXTENSIONS = /* GraphQL */ `
    query GetNavigationMenu($slug: String!) {
        navigationMenus {
            getNavigationMenu(slug: $slug) {
                data {
                    nodes {
                        id
                        extensions {
                            icon
                            weight
                            featured
                        }
                    }
                }
                error {
                    code
                }
            }
        }
    }
`;

const GET_NAVIGATION_MENU_TREE = /* GraphQL */ `
    query GetNavigationMenuTree($slug: String!, $language: String) {
        navigationMenus {
            getNavigationMenuTree(slug: $slug, language: $language) {
                data {
                    slug
                    language
                    nodes
                }
                error {
                    code
                }
            }
        }
    }
`;

const INTROSPECT = /* GraphQL */ `
    query Introspect {
        node: __type(name: "NavigationWebsiteNode") {
            fields {
                name
            }
        }
        extensions: __type(name: "NavigationMenuNodeExtensions") {
            name
        }
    }
`;

const buildHandler = (register?: (c: Container) => void) =>
    useHandler({
        register: c => {
            c.register(TestLinkNodeType);
            register?.(c);
        }
    }).handle();

const buildMenu = async (
    container: Container,
    slug: string,
    tree: NavigationMenuNode[],
    copyTree?: NavigationMenuNode[]
): Promise<void> => {
    const created = await container.resolve(CreateMenuUseCase).execute({
        title: slug,
        slug,
        tree
    });
    expect(created.isOk()).toBe(true);
    const root = created.value!.menu;
    await publishLatest(container, root.menuId);
    if (copyTree) {
        const copy = await createCopy(container, root.menuId, "de", copyTree);
        await publishLatest(container, copy.menuId);
    }
    const triggered = await container.resolve(TriggerGroupBuild).execute({
        groupKeys: [root.menuId]
    });
    expect(triggered.isOk()).toBe(true);
    const tasks = container.resolve(TaskService) as unknown as NoopTaskService;
    const input = tasks.triggered[tasks.triggered.length - 1].input as BuildGroupTaskInput;
    await runBuildTask(container, { input });
};

const query = async (
    document: string,
    variables: Record<string, unknown>,
    params?: UseGraphQLHandlerParams
) => {
    const handler = useGraphQLHandler({
        ...params,
        register: c => {
            c.register(TestLinkNodeType);
            params?.register?.(c);
        }
    });
    const [response] = await handler.invoke({ body: { query: document, variables } });
    return response;
};

describe("Website menu GraphQL", () => {
    it("lists nodes depth-first with parentId", async () => {
        const { container } = await buildHandler();
        await buildMenu(container, "site-tree", [
            link("node-a", [link("node-a1"), link("node-a2", [link("node-a2x")])]),
            link("node-b")
        ]);

        const response = await query(GET_NAVIGATION_MENU, { slug: "site-tree" });
        const result = response.data.navigationMenus.getNavigationMenu;
        expect(result.error).toBeNull();
        expect(result.data.slug).toBe("site-tree");
        expect(result.data.language).toBeNull();
        expect(result.data.nodes.map((n: any) => [n.id, n.parentId])).toEqual([
            ["node-a", null],
            ["node-a1", "node-a"],
            ["node-a2", "node-a"],
            ["node-a2x", "node-a2"],
            ["node-b", null]
        ]);
        expect(result.data.nodes[0]).toMatchObject({
            type: "testLink",
            url: "/node-a",
            path: "/node-a",
            generated: false
        });
    });

    it("reads a language copy and never falls back", async () => {
        const { container } = await buildHandler();
        await buildMenu(container, "site-lang", [link("node-root")], [link("node-de")]);

        const de = await query(GET_NAVIGATION_MENU, { slug: "site-lang", language: "de" });
        const deResult = de.data.navigationMenus.getNavigationMenu;
        expect(deResult.data.language).toBe("de");
        expect(deResult.data.nodes.map((n: any) => n.id)).toEqual(["node-de"]);

        const fr = await query(GET_NAVIGATION_MENU, { slug: "site-lang", language: "fr" });
        expect(fr.data.navigationMenus.getNavigationMenu.error.code).toBe(
            "NavigationMenus/Menu/NotFound"
        );
        expect(fr.data.navigationMenus.getNavigationMenu.data).toBeNull();

        const none = await query(GET_NAVIGATION_MENU, { slug: "site-lang" });
        const noneResult = none.data.navigationMenus.getNavigationMenu;
        expect(noneResult.data.language).toBeNull();
        expect(noneResult.data.nodes.map((n: any) => n.id)).toEqual(["node-root"]);
    });

    it("returns the built menu as a nested tree", async () => {
        const { container } = await buildHandler(c => c.register(QueryFields));
        await buildMenu(container, "site-nested", [
            link("node-a", [link("node-a1", [], { icon: "star" }), link("node-a2")]),
            link("node-b")
        ]);

        const response = await query(
            GET_NAVIGATION_MENU_TREE,
            { slug: "site-nested" },
            { register: c => c.register(QueryFields) }
        );
        const result = response.data.navigationMenus.getNavigationMenuTree;
        expect(result.error).toBeNull();
        expect(result.data.slug).toBe("site-nested");
        expect(result.data.language).toBeNull();
        const [a, b] = result.data.nodes;
        expect(result.data.nodes.map((n: any) => n.id)).toEqual(["node-a", "node-b"]);
        expect(a).toMatchObject({
            type: "testLink",
            title: "node-a",
            url: "/node-a",
            path: "/node-a",
            generated: false
        });
        expect("parentId" in a).toBe(false);
        expect(a.children.map((n: any) => n.id)).toEqual(["node-a1", "node-a2"]);
        expect(a.children[0].extensions.icon).toBe("star");
        expect(a.children[0].children).toEqual([]);
        expect(b.children).toEqual([]);
    });

    it("reads a language copy of the tree and never falls back", async () => {
        const { container } = await buildHandler();
        await buildMenu(container, "site-tree-lang", [link("node-root")], [link("node-de")]);

        const de = await query(GET_NAVIGATION_MENU_TREE, {
            slug: "site-tree-lang",
            language: "de"
        });
        const deResult = de.data.navigationMenus.getNavigationMenuTree;
        expect(deResult.data.language).toBe("de");
        expect(deResult.data.nodes.map((n: any) => n.id)).toEqual(["node-de"]);

        const fr = await query(GET_NAVIGATION_MENU_TREE, {
            slug: "site-tree-lang",
            language: "fr"
        });
        expect(fr.data.navigationMenus.getNavigationMenuTree.error.code).toBe(
            "NavigationMenus/Menu/NotFound"
        );
        expect(fr.data.navigationMenus.getNavigationMenuTree.data).toBeNull();
    });

    it("returns not found for an unknown slug in the tree query", async () => {
        await buildHandler();
        const response = await query(GET_NAVIGATION_MENU_TREE, { slug: "does-not-exist" });
        const result = response.data.navigationMenus.getNavigationMenuTree;
        expect(result.data).toBeNull();
        expect(result.error.code).toBe("NavigationMenus/Menu/NotFound");
    });

    it("drops extension keys of removed fields and returns null for missing ones", async () => {
        const { container } = await buildHandler(c => c.register(BuildFields));
        await buildMenu(container, "site-ext", [
            link("node-a", [], { icon: "star", removedField: "gone" })
        ]);

        const response = await query(
            GET_NAVIGATION_MENU_EXTENSIONS,
            { slug: "site-ext" },
            { register: c => c.register(QueryFields) }
        );
        const result = response.data.navigationMenus.getNavigationMenu;
        expect(result.error).toBeNull();
        expect(result.data.nodes).toEqual([
            { id: "node-a", extensions: { icon: "star", weight: null, featured: null } }
        ]);

        const direct = await (
            await useHandler({
                register: c => {
                    c.register(TestLinkNodeType);
                    c.register(QueryFields);
                }
            }).handle()
        ).container
            .resolve(GetWebsiteMenuUseCase)
            .execute({ slug: "site-ext" });
        expect(direct.value!.nodes[0].extensions).toEqual({
            icon: "star",
            weight: null,
            featured: null
        });
    });

    it("returns null for a stored extension value whose type no longer matches its field", async () => {
        const { container } = await buildHandler(c => c.register(ChangedTypeFields));
        await buildMenu(container, "site-types", [
            link("node-a", [], { icon: 5, weight: "heavy", featured: "yes" })
        ]);

        const response = await query(
            GET_NAVIGATION_MENU_EXTENSIONS,
            { slug: "site-types" },
            { register: c => c.register(QueryFields) }
        );
        const result = response.data.navigationMenus.getNavigationMenu;
        expect(result.error).toBeNull();
        expect(result.data.nodes).toEqual([
            { id: "node-a", extensions: { icon: null, weight: null, featured: null } }
        ]);
    });

    it("rejects an anonymous identity", async () => {
        const { container } = await buildHandler();
        await buildMenu(container, "site-anon", [link("node-a")]);

        const result = await container
            .resolve(IdentityContext)
            .withIdentity(new AnonymousIdentity(), () =>
                container.resolve(GetWebsiteMenuUseCase).execute({ slug: "site-anon" })
            );
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });

    it("rejects an identity without menu read permission", async () => {
        const { container } = await buildHandler();
        await buildMenu(container, "site-denied", [link("node-a")]);

        const response = await query(
            GET_NAVIGATION_MENU,
            { slug: "site-denied" },
            { permissions: [{ name: "navigationMenus.settings", rwd: "rwd" }] }
        );
        expect(response.data.navigationMenus.getNavigationMenu.error.code).toBe(
            "NavigationMenus/Menu/NotAuthorized"
        );
    });

    it("works with only the navigationMenus.menu read permission", async () => {
        const { container } = await buildHandler();
        await buildMenu(container, "site-read", [link("node-a")]);

        const response = await query(
            GET_NAVIGATION_MENU,
            { slug: "site-read" },
            { permissions: [{ name: "navigationMenus.menu", rwd: "r" }] }
        );
        const result = response.data.navigationMenus.getNavigationMenu;
        expect(result.error).toBeNull();
        expect(result.data.nodes.map((n: any) => n.id)).toEqual(["node-a"]);
    });

    it("has no extensions field or type without registered node fields", async () => {
        const response = await query(INTROSPECT, {});
        expect(response.data.node.fields.map((f: any) => f.name)).not.toContain("extensions");
        expect(response.data.extensions).toBeNull();

        const withFields = await query(INTROSPECT, {}, { register: c => c.register(QueryFields) });
        expect(withFields.data.node.fields.map((f: any) => f.name)).toContain("extensions");
        expect(withFields.data.extensions).toEqual({ name: "NavigationMenuNodeExtensions" });
    });
});
