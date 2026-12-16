import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import type { Container } from "@webiny/di";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import { z } from "zod";
import { NavigationNodeType } from "~/api/contracts/index.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationNodeExpansion } from "~/api/contracts/index.js";
import type { NavigationNodeTypeContext } from "~/api/contracts/index.js";
import type { NavigationOverridableSetting } from "~/api/contracts/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestListNodeType } from "~tests/helpers/buildNodeTypes.js";
import { buildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { resetBuildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import type { TestListItem } from "~tests/helpers/buildNodeTypes.js";
import { tokenOf } from "~tests/helpers/menus.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { UpdateMenuUseCase } from "~/api/features/UpdateMenu/abstractions/index.js";
import { PreviewListNodesUseCase } from "~/api/features/PreviewListNodes/abstractions.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

const listNode = (id: string, data: Record<string, unknown>): NavigationMenuNode => ({
    id,
    type: "testList",
    title: id,
    data,
    extensions: {},
    expandPlacement: "children",
    children: []
});

const item = (key: string, url?: string): TestListItem => ({
    key,
    title: `Item ${key}`,
    url,
    watchIds: []
});

const overrideListContexts: NavigationNodeTypeContext[] = [];

/** A list type whose `baseUrl` can be overridden per node; expands `data.items`. */
class TestOverrideListNodeTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "testOverrideList";
    public readonly label = "Test override list";
    public readonly languageAware = false;
    public readonly expands = true;
    public readonly dataSchema = z.record(z.string(), z.unknown());
    public readonly overridableSettings: NavigationOverridableSetting[] = [
        { overrideKey: "baseUrl", settingKey: "baseUrl" }
    ];

    public titleRequired() {
        return true;
    }

    public allowsChildren() {
        return false;
    }

    public watchIds() {
        return [];
    }

    public async resolve(nodes: NavigationMenuNode[]) {
        return nodes.map(node => ({ nodeId: node.id, live: true }));
    }

    public async expand(
        nodes: NavigationMenuNode[],
        context: NavigationNodeTypeContext
    ): Promise<NavigationNodeExpansion[]> {
        overrideListContexts.push(context);
        return nodes.map(node => {
            const listedItems = node.data.items as TestListItem[] | undefined;
            const items = listedItems ?? [];
            const generated = items.map(entry => ({
                key: entry.key,
                type: "testLink",
                title: entry.title,
                url: entry.url,
                watchIds: entry.watchIds
            }));
            return { nodeId: node.id, nodes: generated };
        });
    }
}

const TestOverrideListNodeType = NavigationNodeType.createImplementation({
    implementation: TestOverrideListNodeTypeImpl,
    dependencies: []
});

const setup = async (permissions?: SecurityPermission[]): Promise<Container> => {
    const { container } = await useHandler({
        permissions,
        register: (c: Container) => {
            c.register(TestLinkNodeType);
            c.register(TestListNodeType);
        }
    }).handle();
    return container;
};

const createMenuWithBaseUrl = async (container: Container): Promise<string> => {
    const created = await container
        .resolve(CreateMenuUseCase)
        .execute({ title: "Main", slug: "main", language: "en" });
    expect(created.isOk()).toBe(true);
    const menuId = created.value!.menu.menuId;
    const updated = await container.resolve(UpdateMenuUseCase).execute({
        menuId,
        token: await tokenOf(container, menuId),
        settings: { baseUrl: "https://example.com" }
    });
    expect(updated.isOk()).toBe(true);
    return menuId;
};

describe("PreviewListNodesUseCase", () => {
    beforeEach(() => {
        resetBuildNodeTypeCalls();
        overrideListContexts.length = 0;
    });

    it("previews generated nodes with the menu's settings in one expand call", async () => {
        const container = await setup();
        const menuId = await createMenuWithBaseUrl(container);

        const result = await container.resolve(PreviewListNodesUseCase).execute({
            menuId,
            language: "fr",
            nodes: [
                listNode("list-one", {
                    totalCount: 9,
                    items: [
                        item("a", "/a"),
                        item("b", "/b"),
                        item("js", "javascript:x"),
                        item("none"),
                        item("a", "/a-again"),
                        item("", "/empty")
                    ]
                }),
                listNode("list-two", { items: [item("c", "/c")] })
            ]
        });

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual([
            {
                nodeId: "list-one",
                nodes: [
                    {
                        key: "a",
                        title: "Item a",
                        url: "https://example.com/a",
                        path: "/a",
                        reason: null
                    },
                    {
                        key: "b",
                        title: "Item b",
                        url: "https://example.com/b",
                        path: "/b",
                        reason: null
                    },
                    { key: "js", title: "Item js", url: null, path: null, reason: "unsafeUrl" },
                    { key: "none", title: "Item none", url: null, path: null, reason: "noUrl" }
                ],
                totalCount: 9,
                queryError: null,
                issues: []
            },
            {
                nodeId: "list-two",
                nodes: [
                    {
                        key: "c",
                        title: "Item c",
                        url: "https://example.com/c",
                        path: "/c",
                        reason: null
                    }
                ],
                totalCount: null,
                queryError: null,
                issues: []
            }
        ]);

        expect(buildNodeTypeCalls.expand.testList).toEqual([["list-one", "list-two"]]);
        const contexts = buildNodeTypeCalls.expandContexts.testList;
        expect(contexts).toHaveLength(1);
        // The saved menu's language wins over the input language.
        expect(contexts[0].language).toBe("en");
        expect(contexts[0].settings("list-one").value("baseUrl")).toBe("https://example.com");
    });

    it("returns a query error without nodes", async () => {
        const container = await setup();
        const queryError = { code: "fieldRemoved", field: "category", message: "Removed." };

        const result = await container.resolve(PreviewListNodesUseCase).execute({
            nodes: [listNode("list-one", { error: queryError, items: [item("a", "/a")] })]
        });

        expect(result.value).toEqual([
            { nodeId: "list-one", nodes: [], totalCount: null, queryError, issues: [] }
        ]);
    });

    it("reports invalid, non-list and unknown nodes without expanding them", async () => {
        const container = await setup();

        const result = await container.resolve(PreviewListNodesUseCase).execute({
            nodes: [
                { ...listNode("list-untitled", { items: [item("a", "/a")] }), title: undefined },
                {
                    id: "link-one",
                    type: "testLink",
                    title: "Link",
                    data: { url: "/x" },
                    extensions: {},
                    children: []
                },
                {
                    id: "ghost-one",
                    type: "ghost",
                    title: "Ghost",
                    data: {},
                    extensions: {},
                    children: []
                },
                listNode("list-ok", { items: [item("a", "/a")] })
            ]
        });

        expect(result.isOk()).toBe(true);
        const [untitled, link, ghost, ok] = result.value!;
        expect(untitled.nodes).toEqual([]);
        expect(untitled.issues.map(issue => issue.code)).toEqual(["titleRequired"]);
        expect(untitled.issues[0].nodeId).toBe("list-untitled");
        expect(link.issues).toMatchObject([{ path: "type", nodeId: "link-one", code: "notAList" }]);
        expect(ghost.issues).toMatchObject([
            { path: "type", nodeId: "ghost-one", code: "unknownType" }
        ]);
        expect(ok.issues).toEqual([]);
        expect(ok.nodes).toHaveLength(1);
        // Only the valid list node reaches `expand`.
        expect(buildNodeTypeCalls.expand.testList).toEqual([["list-ok"]]);
    });

    it("uses the input language and no menu settings without a menu", async () => {
        const container = await setup();

        const result = await container.resolve(PreviewListNodesUseCase).execute({
            language: "de",
            nodes: [listNode("list-one", { items: [item("a", "/a")] })]
        });

        expect(result.value![0].nodes).toEqual([
            { key: "a", title: "Item a", url: "/a", path: "/a", reason: null }
        ]);
        const contexts = buildNodeTypeCalls.expandContexts.testList;
        expect(contexts).toHaveLength(1);
        expect(contexts[0].language).toBe("de");
    });

    it("fails validation for zero and for more than 20 nodes", async () => {
        const container = await setup();
        const useCase = container.resolve(PreviewListNodesUseCase);

        const empty = await useCase.execute({ nodes: [] });
        expect(empty.error!.code).toBe("NavigationMenus/Menu/ValidationError");

        const nodes = Array.from({ length: 21 }, (_, index) =>
            listNode(`list-${String(index).padStart(3, "0")}`, {})
        );
        const tooMany = await useCase.execute({ nodes });
        expect(tooMany.error!.code).toBe("NavigationMenus/Menu/ValidationError");
        const tooManyError = tooMany.error as NavigationMenuValidationError;
        expect(tooManyError.data.issues[0].path).toBe("nodes");
        expect(buildNodeTypeCalls.expand).toEqual({});
    });

    it("fails validation when a node has no id to report on", async () => {
        const container = await setup();
        const result = await container.resolve(PreviewListNodesUseCase).execute({
            nodes: ["not a node" as unknown as NavigationMenuNode]
        });
        expect(result.error!.code).toBe("NavigationMenus/Menu/ValidationError");
    });

    it("fails validation when a node with an id has an invalid shape", async () => {
        const container = await setup();
        const result = await container.resolve(PreviewListNodesUseCase).execute({
            nodes: [
                { ...listNode("list-broken", {}), data: "x" as unknown as Record<string, unknown> },
                listNode("list-ok", { items: [item("a", "/a")] })
            ]
        });
        expect(result.error!.code).toBe("NavigationMenus/Menu/ValidationError");
        const error = result.error as NavigationMenuValidationError;
        const issues = error.data.issues;
        expect(issues).toMatchObject([{ nodeId: "list-broken", code: "invalidShape" }]);
        expect(buildNodeTypeCalls.expand).toEqual({});
    });

    it("does not expand a node excluded from sync", async () => {
        const container = await setup();
        const result = await container.resolve(PreviewListNodesUseCase).execute({
            nodes: [
                {
                    ...listNode("list-tomb", { totalCount: 4, items: [item("a", "/a")] }),
                    excludedFromSync: true
                }
            ]
        });
        expect(result.value).toEqual([
            {
                nodeId: "list-tomb",
                nodes: [],
                totalCount: null,
                queryError: null,
                issues: [
                    {
                        path: "excludedFromSync",
                        nodeId: "list-tomb",
                        code: "excludedFromSync",
                        message: expect.any(String)
                    }
                ]
            }
        ]);
        expect(buildNodeTypeCalls.expand).toEqual({});
    });

    it("applies a node's settings overrides to its generated URLs", async () => {
        const { container } = await useHandler({
            register: (c: Container) => {
                c.register(TestOverrideListNodeType);
            }
        }).handle();
        const menuId = await createMenuWithBaseUrl(container);

        const result = await container.resolve(PreviewListNodesUseCase).execute({
            menuId,
            nodes: [
                {
                    ...listNode("list-over", { items: [item("a", "/a")] }),
                    type: "testOverrideList",
                    overrides: { baseUrl: "https://override.com" }
                },
                {
                    ...listNode("list-plain", { items: [item("b", "/b")] }),
                    type: "testOverrideList"
                }
            ]
        });

        expect(result.isOk()).toBe(true);
        const [over, plain] = result.value!;
        expect(over.nodes[0]).toMatchObject({ url: "https://override.com/a", path: "/a" });
        expect(plain.nodes[0]).toMatchObject({ url: "https://example.com/b", path: "/b" });
        expect(overrideListContexts).toHaveLength(1);
        expect(overrideListContexts[0].settings("list-over").value("baseUrl")).toBe(
            "https://override.com"
        );
        expect(overrideListContexts[0].settings("list-plain").value("baseUrl")).toBe(
            "https://example.com"
        );
    });

    it("fails with not found for an unknown menu", async () => {
        const container = await setup();
        const result = await container.resolve(PreviewListNodesUseCase).execute({
            menuId: "missing-menu",
            nodes: [listNode("list-one", {})]
        });
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotFound");
    });

    it("fails with a persistence error when expand throws", async () => {
        const container = await setup();
        const result = await container.resolve(PreviewListNodesUseCase).execute({
            nodes: [listNode("list-one", { fail: true })]
        });
        expect(result.error!.code).toBe("NavigationMenus/Menu/PersistenceError");
    });
});
