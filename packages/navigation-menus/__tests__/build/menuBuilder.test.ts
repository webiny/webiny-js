import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationResolvedSettings } from "~/api/contracts/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { TestTemplateSettingsField } from "~tests/helpers/settings.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestListNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestExtraNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestPageNodeType } from "~tests/helpers/buildNodeTypes.js";
import { testPageTitles } from "~tests/helpers/buildNodeTypes.js";
import { buildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { resetBuildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import type { TestListItem } from "~tests/helpers/buildNodeTypes.js";
import type { NavigationNodeTypeContext } from "~/api/contracts/index.js";
import { SharedReads } from "~/api/domain/SharedReads.js";
import { MenuBuilder } from "~/api/features/MenuBuilder/abstractions.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationSettings } from "~/api/domain/NavigationSettings.js";

const identity = { id: "id-12345678", displayName: "John Doe", type: "admin" };

const settings: NavigationSettings = {
    global: { baseUrl: "https://a.com" },
    languages: {}
};

const menuOf = (tree: NavigationMenuNode[]): NavigationMenu => ({
    id: "menu-1#0001",
    menuId: "menu-1",
    version: 1,
    status: "published",
    locked: true,
    title: "Main",
    tree,
    settings: {},
    systemStamp: null,
    savedOn: "2026-12-03T00:00:00.000Z",
    createdOn: "2026-12-03T00:00:00.000Z",
    savedBy: identity,
    createdBy: identity
});

const node = (
    id: string,
    type: string,
    data: Record<string, unknown>,
    children: NavigationMenuNode[] = [],
    extra: Partial<NavigationMenuNode> = {}
): NavigationMenuNode => ({ id, type, data, extensions: {}, children, ...extra });

const link = (id: string, url: string, children: NavigationMenuNode[] = []) =>
    node(id, "testLink", { url, ref: id }, children, { title: id });

const group = (id: string, children: NavigationMenuNode[] = []) =>
    node(id, "group", {}, children, { title: id });

const item = (key: string, url: string, watchIds: string[] = []): TestListItem => ({
    key,
    title: key,
    url,
    watchIds
});

const getBuilder = async () => {
    const { container } = await useHandler({
        register: c => {
            c.register(TestTemplateSettingsField);
            c.register(TestLinkNodeType);
            c.register(TestListNodeType);
            c.register(TestExtraNodeType);
            c.register(TestPageNodeType);
        }
    }).handle();
    return container.resolve(MenuBuilder);
};

const build = async (tree: NavigationMenuNode[]) => {
    const builder = await getBuilder();
    return builder.execute({ menu: menuOf(tree), settings, reads: new SharedReads() });
};

describe("MenuBuilder", () => {
    beforeEach(() => {
        resetBuildNodeTypeCalls();
    });

    it("builds a live link with base URL and path", async () => {
        const result = await build([link("link-1", "/a")]);
        expect(result.nodes).toHaveLength(1);
        expect(result.nodes[0]).toMatchObject({
            id: "link-1",
            type: "testLink",
            title: "link-1",
            url: "https://a.com/a",
            path: "/a",
            generated: false,
            extensions: {},
            children: []
        });
        expect(result.nodeIssues).toEqual({});
    });

    it("uses the resolution's title when the node has none, else an empty title", async () => {
        const result = await build([
            node("link-1", "testLink", { url: "/a", title: "Resolved" }, [], { title: "  " }),
            node("link-2", "testLink", { url: "/b" })
        ]);
        expect(result.nodes.map(n => n.title)).toEqual(["Resolved", ""]);
    });

    it("keeps target titles of nodes with their own title or without a URL, not of dead targets", async () => {
        const owned = { url: "/a", title: "Target A" };
        const noUrl = { url: "javascript:x", title: "Target B" };
        const result = await build([
            node("link-1", "testLink", owned, [], { title: "Own" }),
            node("link-2", "testLink", noUrl),
            node("link-3", "testLink", { url: "/c", live: false })
        ]);
        expect(result.nodes.map(n => n.title)).toEqual(["Own"]);
        expect(result.targetTitles).toEqual({
            "link-1": { type: "testLink", data: owned, title: "Target A" },
            "link-2": { type: "testLink", data: noUrl, title: "Target B" }
        });
    });

    it("resolves hidden nodes for their title only", async () => {
        testPageTitles["page-1"] = "Page one";
        testPageTitles["page-2"] = "Page two";
        const child = node("page-child", "testPage", { pageId: "page-2" });
        const tombstone = node("page-gone", "testPage", { pageId: "page-1" }, [], {
            excludedFromSync: true
        });
        const unknown = node("odd-1", "missingType", {});
        const list = node("list-1", "testList", { items: [item("x", "/x", ["w1"])] }, [], {
            title: "List",
            hidden: true
        });

        const result = await build([
            link("link-1", "/a"),
            node("page-hidden", "testPage", { pageId: "page-1" }, [child, tombstone, unknown], {
                hidden: true
            }),
            list
        ]);

        expect(result.nodes.map(n => n.id)).toEqual(["link-1"]);
        expect(result.nodeIssues).toEqual({});
        expect(result.generatedWatchIds).toEqual([]);
        expect(result.targetTitles).toEqual({
            "page-hidden": { type: "testPage", data: { pageId: "page-1" }, title: "Page one" },
            "page-child": { type: "testPage", data: { pageId: "page-2" }, title: "Page two" }
        });
        expect(buildNodeTypeCalls.resolve.testPage).toEqual([["page-hidden", "page-child"]]);
        expect(buildNodeTypeCalls.resolve.testList).toEqual([["list-1"]]);
        expect(buildNodeTypeCalls.expand.testList).toBeUndefined();
    });

    it("removes an excludedFromSync node with its children", async () => {
        const result = await build([
            node("link-2", "testLink", { url: "/b" }, [link("link-3", "/c")], {
                excludedFromSync: true
            })
        ]);
        expect(result.nodes).toEqual([]);
        expect(result.nodeIssues).toEqual({});
    });

    it("removes a not-live node with its subtree and reports notLive", async () => {
        const result = await build([
            node("link-1", "testLink", { url: "/a", live: false }, [link("link-2", "/b")])
        ]);
        expect(result.nodes).toEqual([]);
        expect(result.nodeIssues).toEqual({ "link-1": [{ code: "notLive" }] });
    });

    it("removes an unknown type node with its subtree and reports unknownType", async () => {
        const result = await build([node("odd-1", "missingType", {}, [link("link-2", "/b")])]);
        expect(result.nodes).toEqual([]);
        expect(result.nodeIssues).toEqual({ "odd-1": [{ code: "unknownType" }] });
        expect(buildNodeTypeCalls.resolve.testLink).toBeUndefined();
    });

    it("removes a link whose URL cannot be built and reports urlNotBuilt", async () => {
        const result = await build([link("link-1", "javascript:x")]);
        expect(result.nodes).toEqual([]);
        expect(result.nodeIssues).toEqual({ "link-1": [{ code: "urlNotBuilt" }] });
    });

    it("keeps a link without URL as a label when it has live children", async () => {
        const result = await build([link("link-1", "javascript:x", [link("link-2", "/b")])]);
        expect(result.nodes).toHaveLength(1);
        expect(result.nodes[0]).toMatchObject({ id: "link-1", url: null, path: null });
        expect(result.nodes[0].children.map(n => n.id)).toEqual(["link-2"]);
        expect(result.nodeIssues).toEqual({ "link-1": [{ code: "urlNotBuilt" }] });
    });

    it("keeps a group with a live link without an issue", async () => {
        const result = await build([group("group-1", [link("link-1", "/a")])]);
        expect(result.nodes[0]).toMatchObject({
            id: "group-1",
            type: "group",
            url: null,
            path: null
        });
        expect(result.nodes[0].children.map(n => n.id)).toEqual(["link-1"]);
        expect(result.nodeIssues).toEqual({});
    });

    it("removes a group with only a hidden child", async () => {
        const result = await build([
            group("group-1", [node("link-1", "testLink", { url: "/a" }, [], { hidden: true })])
        ]);
        expect(result.nodes).toEqual([]);
        expect(result.nodeIssues).toEqual({});
    });

    it("removes a group whose only child is an empty group", async () => {
        const result = await build([
            group("group-1", [
                group("group-2", [node("link-1", "testLink", { url: "/a" }, [], { hidden: true })])
            ])
        ]);
        expect(result.nodes).toEqual([]);
        expect(result.nodeIssues).toEqual({});
    });

    it("puts generated nodes under a list node in children placement", async () => {
        const result = await build([
            node("list-1", "testList", { items: [item("x", "/x"), item("y", "/y")] }, [], {
                title: "List",
                openIn: "blank",
                expandPlacement: "children"
            })
        ]);
        expect(result.nodes).toHaveLength(1);
        const list = result.nodes[0];
        expect(list).toMatchObject({
            id: "list-1",
            type: "testList",
            title: "List",
            url: null,
            path: null,
            generated: false
        });
        expect(list.children).toEqual([
            {
                id: "list-1:x",
                type: "testLink",
                title: "x",
                url: "https://a.com/x",
                path: "/x",
                openIn: "blank",
                generated: true,
                extensions: {},
                children: []
            },
            {
                id: "list-1:y",
                type: "testLink",
                title: "y",
                url: "https://a.com/y",
                path: "/y",
                openIn: "blank",
                generated: true,
                extensions: {},
                children: []
            }
        ]);
        expect(result.nodeIssues).toEqual({});
    });

    it("puts generated nodes in place of an inline list node", async () => {
        const result = await build([
            link("link-1", "/a"),
            node("list-1", "testList", { items: [item("x", "/x"), item("y", "/y")] }, [], {
                title: "List",
                expandPlacement: "inline"
            }),
            link("link-2", "/b")
        ]);
        expect(result.nodes.map(n => n.id)).toEqual(["link-1", "list-1:x", "list-1:y", "link-2"]);
        expect(result.nodeIssues).toEqual({});
    });

    it("leaves out a generated node with a bad URL and counts it", async () => {
        const result = await build([
            node(
                "list-1",
                "testList",
                { items: [item("x", "/x"), item("bad", "javascript:x")] },
                [],
                { title: "List", expandPlacement: "children" }
            )
        ]);
        expect(result.nodes[0].children.map(n => n.id)).toEqual(["list-1:x"]);
        expect(result.nodeIssues).toEqual({
            "list-1": [{ code: "generatedUrlNotBuilt", count: 1 }]
        });
    });

    it("keeps the first generated node of a repeated key and skips an empty key", async () => {
        const result = await build([
            node(
                "list-1",
                "testList",
                {
                    items: [
                        item("x", "/x"),
                        item("x", "/other"),
                        item("", "/empty"),
                        item("y", "/y")
                    ]
                },
                [],
                { title: "List", expandPlacement: "children" }
            )
        ]);
        expect(result.nodes[0].children.map(n => [n.id, n.url])).toEqual([
            ["list-1:x", "https://a.com/x"],
            ["list-1:y", "https://a.com/y"]
        ]);
        expect(result.nodeIssues).toEqual({});
    });

    it("gives a generated node without a title an empty title", async () => {
        const untitled = { ...item("x", "/x"), title: null } as unknown as TestListItem;
        const result = await build([
            node("list-1", "testList", { items: [untitled] }, [], {
                title: "List",
                expandPlacement: "children"
            })
        ]);
        expect(result.nodes[0].children.map(n => n.title)).toEqual([""]);
    });

    it("removes a list node in children placement with zero items without an issue", async () => {
        const result = await build([
            node("list-1", "testList", { items: [] }, [], {
                title: "List",
                expandPlacement: "children"
            })
        ]);
        expect(result.nodes).toEqual([]);
        expect(result.nodeIssues).toEqual({});
    });

    it("reports a query error as queryInvalid and generates nothing", async () => {
        const result = await build([
            node(
                "list-1",
                "testList",
                {
                    items: [item("x", "/x")],
                    error: { code: "fieldRemoved", field: "region", message: "Field removed." }
                },
                [],
                { title: "List", expandPlacement: "children" }
            )
        ]);
        expect(result.nodes).toEqual([]);
        expect(result.nodeIssues).toEqual({
            "list-1": [{ code: "queryInvalid", reason: "fieldRemoved", field: "region" }]
        });
    });

    it("copies the query error area into the issue", async () => {
        const result = await build([
            node(
                "list-1",
                "testList",
                {
                    items: [],
                    error: {
                        code: "fieldRemoved",
                        field: "region",
                        area: "conditions",
                        message: "Field removed."
                    }
                },
                [],
                { title: "List", expandPlacement: "children" }
            )
        ]);
        expect(result.nodeIssues).toEqual({
            "list-1": [
                { code: "queryInvalid", reason: "fieldRemoved", field: "region", area: "conditions" }
            ]
        });
    });

    it("calls resolve once per type with all its nodes and expand once", async () => {
        await build([
            link("link-1", "/a", [link("link-2", "/b")]),
            node("list-1", "testList", { items: [] }, [], { title: "L1" }),
            group("group-1", [
                link("link-3", "/c"),
                node("list-2", "testList", { items: [] }, [], { title: "L2" })
            ])
        ]);
        expect(buildNodeTypeCalls.resolve.testLink).toEqual([["link-1", "link-2", "link-3"]]);
        expect(buildNodeTypeCalls.resolve.testList).toEqual([["list-1", "list-2"]]);
        expect(buildNodeTypeCalls.expand.testList).toEqual([["list-1", "list-2"]]);
    });

    it("applies a node override to that node's URL only", async () => {
        const result = await build([
            node("link-1", "testLink", { url: "/a" }, [], { overrides: { prefix: "/en" } }),
            link("link-2", "/b")
        ]);
        expect(result.nodes.map(n => n.url)).toEqual(["https://a.com/en/a", "https://a.com/b"]);
    });

    it("returns the union of the generated nodes' watch ids", async () => {
        const result = await build([
            node(
                "list-1",
                "testList",
                { items: [item("x", "/x", ["w1", "w2"]), item("y", "/y", ["w2", "w3"])] },
                [],
                { title: "L1" }
            ),
            node("list-2", "testList", { items: [item("z", "/z", ["w4"])] }, [], {
                title: "L2",
                expandPlacement: "inline"
            })
        ]);
        expect([...result.generatedWatchIds].sort()).toEqual(["w1", "w2", "w3", "w4"]);
    });

    it("carries a reported match count on the expansion without changing the built nodes", async () => {
        const items = [item("a", "/a"), item("b", "/b")];
        const withCount = node("list-1", "testList", { items, totalCount: 7 }, [], {
            title: "L1"
        });
        const withoutCount = node("list-1", "testList", { items }, [], { title: "L1" });

        const { container } = await useHandler({
            register: c => {
                c.register(TestTemplateSettingsField);
                c.register(TestLinkNodeType);
                c.register(TestListNodeType);
            }
        }).handle();
        const registry = container.resolve(NodeTypeRegistry);
        const emptySettings: NavigationResolvedSettings = {
            levels: [],
            value: () => undefined,
            source: () => undefined
        };
        const listType = registry.get("testList")!;
        const context: NavigationNodeTypeContext = {
            settings: () => emptySettings,
            once: (_key, read) => read()
        };
        const [counted] = await listType.expand!([withCount], context);
        const [uncounted] = await listType.expand!([withoutCount], context);

        expect(counted.totalCount).toBe(7);
        expect(counted.nodes).toHaveLength(2);
        expect(uncounted).not.toHaveProperty("totalCount");

        const built = await build([withCount]);
        const builtWithout = await build([withoutCount]);
        expect(built.nodes).toEqual(builtWithout.nodes);
    });
});

describe("SharedReads", () => {
    it("shares a running read and forgets a rejected one", async () => {
        const reads = new SharedReads();
        let calls = 0;
        const read = async () => {
            calls++;
            if (calls === 1) {
                throw new Error("Down");
            }
            return calls;
        };

        const failed = [reads.once("key", read), reads.once("key", read)];
        await expect(failed[0]).rejects.toThrow("Down");
        await expect(failed[1]).rejects.toThrow("Down");
        await expect(reads.once("key", read)).resolves.toBe(2);
        await expect(reads.once("key", read)).resolves.toBe(2);
    });
});
