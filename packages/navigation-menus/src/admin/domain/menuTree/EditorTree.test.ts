import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { EditorNode } from "./EditorNode.js";
import type { NodeKindResolver } from "./EditorNode.js";
import { EditorTree } from "./EditorTree.js";
import { EditorTreeEdits } from "./EditorTreeEdits.js";
import { EditorTreeMoves } from "./EditorTreeMoves.js";
import { EditorTreeRows } from "./EditorTreeRows.js";
import type { GeneratedRows } from "./EditorTreeRows.js";
import type { ListPreviewState } from "./EditorTreeRows.js";

const node = (id: string, type: string, children: EditorNode[] = []): EditorNode => ({
    id,
    type,
    title: id,
    data: {},
    extensions: {},
    children
});

const kinds: NodeKindResolver = {
    isKnown: type => type !== "mystery",
    expands: type => type === "testList"
};

/**
 * a(external)
 * b(external)
 *   b1
 *   b2
 *     b2a
 *       b2a1
 *   b3
 * list(testList)
 * odd(mystery)
 *   o1, o2
 */
const fixture = (): EditorNode[] => [
    node("a", "external"),
    node("b", "external", [
        node("b1", "external"),
        node("b2", "external", [node("b2a", "external", [node("b2a1", "external")])]),
        node("b3", "external")
    ]),
    node("list", "testList"),
    node("odd", "mystery", [node("o1", "external"), node("o2", "external")])
];

const chain = (length: number): EditorNode => {
    let current = node(`c${length}`, "external");
    for (let level = length - 1; level >= 1; level--) {
        current = node(`c${level}`, "external", [current]);
    }
    return current;
};

const ids = (nodes: EditorNode[]): string[] => nodes.map(n => n.id);

describe("EditorTree.splitTombstones", () => {
    it("removes tombstones at any depth in walk order", () => {
        const input = fixture();
        input[0] = { ...input[0], excludedFromSync: true };
        input[1].children[1] = {
            ...input[1].children[1],
            excludedFromSync: true
        };
        const clone = structuredClone(input);

        const { tree, tombstones } = EditorTree.splitTombstones(input);

        expect(ids(tombstones)).toEqual(["a", "b2"]);
        expect(tombstones[1].children).toHaveLength(1);
        expect(ids(tree)).toEqual(["b", "list", "odd"]);
        expect(ids(tree[0].children)).toEqual(["b1", "b3"]);
        expect(input).toEqual(clone);
    });
});

describe("EditorTreeEdits", () => {
    it("inserts at the end and at an index", () => {
        const tree = fixture();
        const added = node("n", "external");
        expect(ids(EditorTreeEdits.insertNode(tree, added, null))).toEqual([
            "a",
            "b",
            "list",
            "odd",
            "n"
        ]);
        expect(ids(EditorTreeEdits.insertNode(tree, added, "b", 1)[1].children)).toEqual([
            "b1",
            "n",
            "b2",
            "b3"
        ]);
        expect(
            ids(
                EditorTreeEdits.insertNode(tree, added, "b2a1")[1].children[1].children[0]
                    .children[0].children
            )
        ).toEqual(["n"]);
    });

    it("removes a subtree without mutating the input", () => {
        const tree = fixture();
        const clone = structuredClone(tree);
        const next = EditorTreeEdits.removeNode(tree, "b2");
        expect(EditorTree.findNode(next, "b2a1")).toBeNull();
        expect(ids(next[1].children)).toEqual(["b1", "b3"]);
        expect(Object.is(next, tree)).toBe(false);
        expect(tree).toEqual(clone);
    });

    it("moves into another parent keeping the other order", () => {
        const next = EditorTreeEdits.moveNode(fixture(), "a", { parentId: "b", index: 1 });
        expect(ids(next)).toEqual(["b", "list", "odd"]);
        expect(ids(next[0].children)).toEqual(["b1", "a", "b2", "b3"]);
    });

    it("moves within the same parent to index 0", () => {
        const next = EditorTreeEdits.moveNode(fixture(), "b3", { parentId: "b", index: 0 });
        expect(ids(next[1].children)).toEqual(["b3", "b1", "b2"]);
    });

    it("updates a node", () => {
        const tree = fixture();
        const next = EditorTreeEdits.updateNode(tree, "b2a", { title: "New" });
        expect(EditorTree.findNode(next, "b2a")?.title).toBe("New");
        expect(EditorTree.findNode(tree, "b2a")?.title).toBe("b2a");
        expect(EditorTree.findNode(next, "b2a")?.children).toHaveLength(1);
        // Only the path to the node is copied; `list` and `odd` come after it.
        expect(next[2]).toBe(tree[2]);
        expect(next[3]).toBe(tree[3]);
    });

    it("removes a key whose patch value is undefined", () => {
        const tree = EditorTreeEdits.updateNode(fixture(), "b2a", {
            expandPlacement: "inline",
            hidden: true
        });
        const next = EditorTreeEdits.updateNode(tree, "b2a", {
            expandPlacement: undefined,
            hidden: undefined
        });
        const node = EditorTree.findNode(next, "b2a") ?? {};
        expect(Object.hasOwn(node, "expandPlacement")).toBe(false);
        expect(Object.hasOwn(node, "hidden")).toBe(false);
        expect(EditorTree.findNode(next, "b2a")?.title).toBe("b2a");
    });
});

describe("EditorTreeEdits.liftChildren", () => {
    it("moves a root node's children right after it, in order", () => {
        const tree = fixture();
        const clone = structuredClone(tree);
        const next = EditorTreeEdits.liftChildren(tree, "b");
        expect(ids(next)).toEqual(["a", "b", "b1", "b2", "b3", "list", "odd"]);
        expect(next[1].children).toEqual([]);
        expect(tree).toEqual(clone);
    });

    it("moves a nested node's children into its parent's list right after it", () => {
        const next = EditorTreeEdits.liftChildren(fixture(), "b2");
        expect(ids(next[1].children)).toEqual(["b1", "b2", "b2a", "b3"]);
        expect(EditorTree.findNode(next, "b2")?.children).toEqual([]);
    });

    it("keeps the grandchildren and their ids under the lifted children", () => {
        const next = EditorTreeEdits.liftChildren(fixture(), "b");
        expect(EditorTree.findNode(next, "b2")?.children.map(child => child.id)).toEqual(["b2a"]);
        expect(ids(EditorTree.findNode(next, "b2a")?.children ?? [])).toEqual(["b2a1"]);
        expect(EditorTree.findPosition(next, "b2a")).toEqual({ parentId: "b2", index: 0 });
    });

    it("leaves the tree unchanged for a node without children or an unknown id", () => {
        const tree = fixture();
        expect(EditorTreeEdits.liftChildren(tree, "a")).toBe(tree);
        expect(EditorTreeEdits.liftChildren(tree, "nope")).toBe(tree);
    });
});

describe("EditorTreeMoves", () => {
    it("moves up and down within the parent", () => {
        const tree = fixture();
        expect(EditorTreeMoves.moveUpPosition(tree, "b2")).toEqual({ parentId: "b", index: 0 });
        expect(EditorTreeMoves.moveUpPosition(tree, "b1")).toBeNull();
        expect(EditorTreeMoves.moveDownPosition(tree, "b2")).toEqual({ parentId: "b", index: 2 });
        expect(EditorTreeMoves.moveDownPosition(tree, "b3")).toBeNull();
        expect(EditorTreeMoves.moveDownPosition(tree, "a")).toEqual({ parentId: null, index: 1 });
    });

    it("indents into the previous sibling", () => {
        const tree = fixture();
        expect(EditorTreeMoves.indentPosition(tree, "b1")).toBeNull();
        expect(EditorTreeMoves.indentPosition(tree, "b3")).toEqual({ parentId: "b2", index: 1 });
        expect(EditorTreeMoves.indentPosition(tree, "b2")).toEqual({ parentId: "b1", index: 0 });
    });

    it("outdents right after the parent", () => {
        const tree = fixture();
        expect(EditorTreeMoves.outdentPosition(tree, "a")).toBeNull();
        expect(EditorTreeMoves.outdentPosition(tree, "b2")).toEqual({ parentId: null, index: 2 });
        expect(EditorTreeMoves.outdentPosition(tree, "b2a")).toEqual({ parentId: "b", index: 2 });
    });

    it("detects the own position", () => {
        const tree = fixture();
        expect(EditorTreeMoves.isSamePosition(tree, "b2", { parentId: "b", index: 1 })).toBe(true);
        expect(EditorTreeMoves.isSamePosition(tree, "b2", { parentId: "b", index: 2 })).toBe(false);
    });
});

describe("EditorTreeMoves.canMoveTo", () => {
    it("refuses self, descendant and non-containers", () => {
        const tree = fixture();
        expect(EditorTreeMoves.canMoveTo(tree, "b", { parentId: "b", index: 0 }, kinds)).toBe(
            "self"
        );
        expect(EditorTreeMoves.canMoveTo(tree, "b", { parentId: "b2a", index: 0 }, kinds)).toBe(
            "descendant"
        );
        expect(EditorTreeMoves.canMoveTo(tree, "a", { parentId: "list", index: 0 }, kinds)).toBe(
            "notAContainer"
        );
        expect(EditorTreeMoves.canMoveTo(tree, "a", { parentId: "odd", index: 0 }, kinds)).toBe(
            "notAContainer"
        );
        expect(EditorTreeMoves.canMoveTo(tree, "a", { parentId: "b", index: 0 }, kinds)).toBeNull();
        expect(
            EditorTreeMoves.canMoveTo(tree, "b2", { parentId: null, index: 0 }, kinds)
        ).toBeNull();
    });

    it("limits the depth", () => {
        const subtree = node("s", "external", [node("s2", "external", [node("s3", "external")])]);
        const deepTree = [chain(8), subtree];
        expect(EditorTree.depthOf(deepTree, "c8")).toBe(8);
        expect(EditorTreeMoves.canMoveTo(deepTree, "s", { parentId: "c8", index: 0 }, kinds)).toBe(
            "tooDeep"
        );
        expect(
            EditorTreeMoves.canMoveTo(deepTree, "s", { parentId: "c7", index: 0 }, kinds)
        ).toBeNull();
    });
});

describe("EditorTree", () => {
    it("answers structure questions", () => {
        const tree = fixture();
        expect(EditorTree.depthOf(tree, "a")).toBe(1);
        expect(EditorTree.depthOf(tree, "b2a1")).toBe(4);
        expect(EditorTree.depthOf(tree, "missing")).toBe(0);
        expect(EditorTree.subtreeHeight(tree[0])).toBe(1);
        expect(EditorTree.subtreeHeight(tree[1])).toBe(4);
        expect(EditorTree.countDescendants(tree[1])).toBe(5);
        expect(EditorTree.countNodes(tree)).toBe(11);
        expect(EditorTree.countListNodes(tree, kinds)).toBe(1);
        expect(ids(EditorTree.listNodesInOrder(tree, kinds))).toEqual(["list"]);
        expect(ids(EditorTree.nodePath(tree, "b2a1"))).toEqual(["b", "b2", "b2a"]);
        expect(EditorTree.nodePath(tree, "a")).toEqual([]);
        expect(EditorTree.findPosition(tree, "o2")).toEqual({ parentId: "odd", index: 1 });
        expect(EditorTree.findPosition(tree, "missing")).toBeNull();
    });

    it("orders visible rows with a collapsed parent", () => {
        const tree = fixture();
        expect(EditorTree.visibleOrder(tree, new Set(["b"]), null)).toEqual([
            "a",
            "b",
            "b1",
            "b2",
            "b3",
            "list",
            "odd"
        ]);
    });

    it("limits visible rows to the filter", () => {
        const tree = fixture();
        const filter = new Set(["b", "b2", "b2a", "o1", "odd"]);
        expect(EditorTree.visibleOrder(tree, new Set(), filter)).toEqual([
            "b",
            "b2",
            "b2a",
            "odd",
            "o1"
        ]);
    });
});

describe("EditorTreeRows.from", () => {
    const generatedRows = (): GeneratedRows => ({
        rows: Array.from({ length: 5 }, (_, index) => ({
            key: `k${index + 1}`,
            title: `Row ${index + 1}`,
            url: index === 0 ? null : `/row-${index + 1}`
        })),
        showAllCount: 7
    });
    const LOADED: ListPreviewState = { status: "loaded", readLabel: "14:32" };
    const build = (
        overrides: Partial<Parameters<typeof EditorTreeRows.from>[0]> = {}
    ): ReturnType<typeof EditorTreeRows.from> =>
        EditorTreeRows.from({
            tree: fixture(),
            kinds,
            nodeLabel: item => item.title ?? item.type,
            selectedId: "b1",
            generated: {},
            expandedIds: new Set(),
            previewStates: {},
            previewsEnabled: true,
            filterIds: null,
            ...overrides
        });
    const withPlacement = (placement: "children" | "inline"): EditorNode[] =>
        fixture().map(item =>
            item.id === "list" ? { ...item, expandPlacement: placement } : item
        );
    const byId = (rows: ReturnType<typeof EditorTreeRows.from>, id: string) =>
        rows.find(row => row.id === id);
    const childrenOf = (rows: ReturnType<typeof EditorTreeRows.from>, id: string) =>
        rows.filter(row => row.parentId === id);

    it("uses the root id and marks the selected node", () => {
        const rows = build();
        expect(byId(rows, "a")?.parentId).toBe("0");
        expect(byId(rows, "b1")?.parentId).toBe("b");
        expect(byId(rows, "b1")?.active).toBe(true);
        expect(byId(rows, "a")?.active).toBe(false);
    });

    it("computes droppable", () => {
        expect(byId(build(), "a")?.droppable).toBe(true);
        expect(byId(build(), "odd")?.droppable).toBe(true);
        expect(byId(build(), "list")?.droppable).toBe(true);
        expect(byId(build({ previewsEnabled: false }), "list")?.droppable).toBe(false);
    });

    it("gives a collapsed list node of either placement the arrow and no child rows", () => {
        for (const placement of ["children", "inline"] as const) {
            const rows = build({
                tree: withPlacement(placement),
                generated: { list: generatedRows() },
                previewStates: { list: LOADED }
            });
            expect(byId(rows, "list")?.droppable).toBe(true);
            expect(byId(rows, "list")?.data).toEqual({ kind: "node", nodeId: "list" });
            expect(childrenOf(rows, "list")).toEqual([]);
            expect(rows.some(row => row.data?.kind !== "node")).toBe(false);
        }
    });

    it("gives an expanded loading list node no child rows", () => {
        const rows = build({
            generated: { list: generatedRows() },
            expandedIds: new Set(["list"]),
            previewStates: { list: { status: "loading", readLabel: "14:32" } }
        });
        expect(byId(rows, "list")?.data).toEqual({ kind: "node", nodeId: "list" });
        expect(childrenOf(rows, "list")).toEqual([]);
    });

    it("puts the info row, the rows and Show all under an expanded loaded list node", () => {
        for (const placement of ["children", "inline"] as const) {
            const rows = build({
                tree: withPlacement(placement),
                generated: { list: generatedRows() },
                expandedIds: new Set(["list"]),
                previewStates: { list: LOADED }
            });
            const under = childrenOf(rows, "list");
            expect(under.map(row => row.label)).toEqual([
                "Preview from 14:32 · may differ from the live menu",
                "Row 1",
                "Row 2",
                "Row 3",
                "Row 4",
                "Row 5",
                "Show all (7)"
            ]);
            expect(under.every(row => row.droppable === false)).toBe(true);
            expect(under[0].data).toEqual({ kind: "previewInfo", nodeId: "list" });
            expect(under[1].data).toEqual({
                kind: "generated",
                nodeId: "list",
                generatedKey: "k1",
                url: null
            });
            expect(under[2].data?.url).toBe("/row-2");
            expect(under[6].data).toEqual({ kind: "showAll", nodeId: "list" });
            expect(byId(rows, "list")?.data).toEqual({ kind: "node", nodeId: "list" });
            // Every preview row comes right after its list node.
            const order = rows.map(row => row.id);
            expect(order.slice(order.indexOf("list") + 1, order.indexOf("list") + 8)).toEqual(
                under.map(row => row.id)
            );
        }
    });

    it("omits the show-all row without a count", () => {
        const rows = build({
            generated: { list: { ...generatedRows(), showAllCount: null } },
            expandedIds: new Set(["list"]),
            previewStates: { list: LOADED }
        });
        expect(byId(rows, "all:list")).toBeUndefined();
    });

    it("shows only the info row under a loaded list node without rows", () => {
        const rows = build({
            expandedIds: new Set(["list"]),
            previewStates: { list: LOADED }
        });
        expect(childrenOf(rows, "list").map(row => row.data?.kind)).toEqual(["previewInfo"]);
    });

    it("puts one info row under an expanded failed list node", () => {
        const rows = build({
            expandedIds: new Set(["list"]),
            previewStates: { list: { status: "failed", readLabel: null } }
        });
        const under = childrenOf(rows, "list");
        expect(under).toHaveLength(1);
        expect(under[0]).toMatchObject({
            label: "Couldn't load the preview.",
            droppable: false,
            data: { kind: "previewInfo", nodeId: "list" }
        });
    });

    it("shows no preview rows when previews are off", () => {
        const rows = build({
            generated: { list: generatedRows() },
            expandedIds: new Set(["list"]),
            previewStates: { list: LOADED },
            previewsEnabled: false
        });
        expect(rows.some(row => row.data?.kind !== "node")).toBe(false);
    });

    it("keeps only filtered ids", () => {
        const rows = build({ filterIds: new Set(["b", "b1"]) });
        expect(rows.map(row => row.id)).toEqual(["b", "b1"]);
    });

    it("never keeps a list node visible for its preview rows in a search", () => {
        const rows = build({
            generated: { list: generatedRows() },
            expandedIds: new Set(["list"]),
            previewStates: { list: LOADED },
            filterIds: new Set(["b", "b1"])
        });
        expect(rows.map(row => row.id)).toEqual(["b", "b1"]);
    });

    it("shows the preview of a list node that is a search hit, its rows not being hits", () => {
        const rows = build({
            generated: { list: generatedRows() },
            expandedIds: new Set(["list"]),
            previewStates: { list: LOADED },
            filterIds: new Set(["list"])
        });
        expect(rows[0].id).toBe("list");
        expect(childrenOf(rows, "list")).toHaveLength(7);
    });
});
