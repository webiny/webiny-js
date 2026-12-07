import { describe, expect, it } from "vitest";
import type { EditorNode, NodeKindResolver } from "./EditorNode.js";
import { splitTombstones } from "./splitTombstones.js";
import {
    countDescendants,
    countListNodes,
    countNodes,
    depthOf,
    findNode,
    findPosition,
    listNodesInOrder,
    nodePath,
    subtreeHeight,
    visibleOrder
} from "./treeQueries.js";
import { insertNode, moveNode, removeNode, updateNode } from "./treeEdits.js";
import {
    indentPosition,
    isSamePosition,
    moveDownPosition,
    moveUpPosition,
    outdentPosition
} from "./movePositions.js";
import { canMoveTo } from "./canMoveTo.js";
import { toTreeNodes } from "./toTreeNodes.js";
import type { GeneratedRows } from "./toTreeNodes.js";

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

describe("splitTombstones", () => {
    it("removes tombstones at any depth in walk order", () => {
        const input = fixture();
        input[0] = { ...input[0], excludedFromSync: true };
        input[1].children[1] = {
            ...input[1].children[1],
            excludedFromSync: true
        };
        const clone = structuredClone(input);

        const { tree, tombstones } = splitTombstones(input);

        expect(ids(tombstones)).toEqual(["a", "b2"]);
        expect(tombstones[1].children).toHaveLength(1);
        expect(ids(tree)).toEqual(["b", "list", "odd"]);
        expect(ids(tree[0].children)).toEqual(["b1", "b3"]);
        expect(input).toEqual(clone);
    });
});

describe("treeEdits", () => {
    it("inserts at the end and at an index", () => {
        const tree = fixture();
        const added = node("n", "external");
        expect(ids(insertNode(tree, added, null))).toEqual(["a", "b", "list", "odd", "n"]);
        expect(ids(insertNode(tree, added, "b", 1)[1].children)).toEqual(["b1", "n", "b2", "b3"]);
        expect(
            ids(insertNode(tree, added, "b2a1")[1].children[1].children[0].children[0].children)
        ).toEqual(["n"]);
    });

    it("removes a subtree without mutating the input", () => {
        const tree = fixture();
        const clone = structuredClone(tree);
        const next = removeNode(tree, "b2");
        expect(findNode(next, "b2a1")).toBeNull();
        expect(ids(next[1].children)).toEqual(["b1", "b3"]);
        expect(Object.is(next, tree)).toBe(false);
        expect(tree).toEqual(clone);
    });

    it("moves into another parent keeping the other order", () => {
        const next = moveNode(fixture(), "a", { parentId: "b", index: 1 });
        expect(ids(next)).toEqual(["b", "list", "odd"]);
        expect(ids(next[0].children)).toEqual(["b1", "a", "b2", "b3"]);
    });

    it("moves within the same parent to index 0", () => {
        const next = moveNode(fixture(), "b3", { parentId: "b", index: 0 });
        expect(ids(next[1].children)).toEqual(["b3", "b1", "b2"]);
    });

    it("updates a node", () => {
        const tree = fixture();
        const next = updateNode(tree, "b2a", { title: "New" });
        expect(findNode(next, "b2a")?.title).toBe("New");
        expect(findNode(tree, "b2a")?.title).toBe("b2a");
        expect(findNode(next, "b2a")?.children).toHaveLength(1);
    });

    it("removes a key whose patch value is undefined", () => {
        const tree = updateNode(fixture(), "b2a", { expandPlacement: "inline", hidden: true });
        const next = updateNode(tree, "b2a", { expandPlacement: undefined, hidden: undefined });
        const node = findNode(next, "b2a") ?? {};
        expect(Object.hasOwn(node, "expandPlacement")).toBe(false);
        expect(Object.hasOwn(node, "hidden")).toBe(false);
        expect(findNode(next, "b2a")?.title).toBe("b2a");
    });
});

describe("movePositions", () => {
    it("moves up and down within the parent", () => {
        const tree = fixture();
        expect(moveUpPosition(tree, "b2")).toEqual({ parentId: "b", index: 0 });
        expect(moveUpPosition(tree, "b1")).toBeNull();
        expect(moveDownPosition(tree, "b2")).toEqual({ parentId: "b", index: 2 });
        expect(moveDownPosition(tree, "b3")).toBeNull();
        expect(moveDownPosition(tree, "a")).toEqual({ parentId: null, index: 1 });
    });

    it("indents into the previous sibling", () => {
        const tree = fixture();
        expect(indentPosition(tree, "b1")).toBeNull();
        expect(indentPosition(tree, "b3")).toEqual({ parentId: "b2", index: 1 });
        expect(indentPosition(tree, "b2")).toEqual({ parentId: "b1", index: 0 });
    });

    it("outdents right after the parent", () => {
        const tree = fixture();
        expect(outdentPosition(tree, "a")).toBeNull();
        expect(outdentPosition(tree, "b2")).toEqual({ parentId: null, index: 2 });
        expect(outdentPosition(tree, "b2a")).toEqual({ parentId: "b", index: 2 });
    });

    it("detects the own position", () => {
        const tree = fixture();
        expect(isSamePosition(tree, "b2", { parentId: "b", index: 1 })).toBe(true);
        expect(isSamePosition(tree, "b2", { parentId: "b", index: 2 })).toBe(false);
    });
});

describe("canMoveTo", () => {
    it("refuses self, descendant and non-containers", () => {
        const tree = fixture();
        expect(canMoveTo(tree, "b", { parentId: "b", index: 0 }, kinds)).toBe("self");
        expect(canMoveTo(tree, "b", { parentId: "b2a", index: 0 }, kinds)).toBe("descendant");
        expect(canMoveTo(tree, "a", { parentId: "list", index: 0 }, kinds)).toBe("notAContainer");
        expect(canMoveTo(tree, "a", { parentId: "odd", index: 0 }, kinds)).toBe("notAContainer");
        expect(canMoveTo(tree, "a", { parentId: "b", index: 0 }, kinds)).toBeNull();
        expect(canMoveTo(tree, "b2", { parentId: null, index: 0 }, kinds)).toBeNull();
    });

    it("limits the depth", () => {
        const subtree = node("s", "external", [node("s2", "external", [node("s3", "external")])]);
        const deepTree = [chain(8), subtree];
        expect(depthOf(deepTree, "c8")).toBe(8);
        expect(canMoveTo(deepTree, "s", { parentId: "c8", index: 0 }, kinds)).toBe("tooDeep");
        expect(canMoveTo(deepTree, "s", { parentId: "c7", index: 0 }, kinds)).toBeNull();
    });
});

describe("treeQueries", () => {
    it("answers structure questions", () => {
        const tree = fixture();
        expect(depthOf(tree, "a")).toBe(1);
        expect(depthOf(tree, "b2a1")).toBe(4);
        expect(depthOf(tree, "missing")).toBe(0);
        expect(subtreeHeight(tree[0])).toBe(1);
        expect(subtreeHeight(tree[1])).toBe(4);
        expect(countDescendants(tree[1])).toBe(5);
        expect(countNodes(tree)).toBe(11);
        expect(countListNodes(tree, kinds)).toBe(1);
        expect(ids(listNodesInOrder(tree, kinds))).toEqual(["list"]);
        expect(ids(nodePath(tree, "b2a1"))).toEqual(["b", "b2", "b2a"]);
        expect(nodePath(tree, "a")).toEqual([]);
        expect(findPosition(tree, "o2")).toEqual({ parentId: "odd", index: 1 });
        expect(findPosition(tree, "missing")).toBeNull();
    });

    it("orders visible rows with a collapsed parent", () => {
        const tree = fixture();
        expect(visibleOrder(tree, new Set(["b"]), null)).toEqual([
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
        expect(visibleOrder(tree, new Set(), filter)).toEqual(["b", "b2", "b2a", "odd", "o1"]);
    });
});

describe("toTreeNodes", () => {
    const generatedRows = (placement: "children" | "inline"): GeneratedRows => ({
        placement,
        rows: [
            { key: "k1", title: "One", url: "/one" },
            { key: "k2", title: "Two", url: null }
        ],
        showAllCount: 7
    });
    const build = (
        overrides: Partial<Parameters<typeof toTreeNodes>[0]> = {}
    ): ReturnType<typeof toTreeNodes> =>
        toTreeNodes({
            tree: fixture(),
            kinds,
            selectedId: "b1",
            generated: {},
            showGenerated: true,
            filterIds: null,
            ...overrides
        });
    const byId = (rows: ReturnType<typeof toTreeNodes>, id: string) =>
        rows.find(row => row.id === id);

    it("uses the root id and marks the selected node", () => {
        const rows = build();
        expect(byId(rows, "a")?.parentId).toBe("0");
        expect(byId(rows, "b1")?.parentId).toBe("b");
        expect(byId(rows, "b1")?.active).toBe(true);
        expect(byId(rows, "a")?.active).toBe(false);
    });

    it("computes droppable", () => {
        expect(byId(build(), "a")?.droppable).toBe(true);
        expect(byId(build(), "list")?.droppable).toBe(false);
        expect(byId(build(), "odd")?.droppable).toBe(true);
        expect(
            byId(build({ generated: { list: generatedRows("children") } }), "list")?.droppable
        ).toBe(true);
        expect(
            byId(build({ generated: { list: generatedRows("inline") } }), "list")?.droppable
        ).toBe(false);
        expect(
            byId(
                build({ generated: { list: generatedRows("children") }, showGenerated: false }),
                "list"
            )?.droppable
        ).toBe(true);
    });

    it("places children rows under the list node", () => {
        const rows = build({ generated: { list: generatedRows("children") } });
        expect(byId(rows, "gen:list:k1")).toMatchObject({
            parentId: "list",
            droppable: false,
            data: { kind: "generated", nodeId: "list", generatedKey: "k1" }
        });
        expect(byId(rows, "all:list")).toMatchObject({
            parentId: "list",
            label: "Show all (7)",
            droppable: false,
            data: { kind: "showAll", nodeId: "list" }
        });
    });

    it("places inline rows after the list node with its parent", () => {
        const rows = build({ generated: { list: generatedRows("inline") } });
        const order = rows.map(row => row.id);
        expect(order.slice(order.indexOf("list"), order.indexOf("list") + 4)).toEqual([
            "list",
            "gen:list:k1",
            "gen:list:k2",
            "all:list"
        ]);
        expect(byId(rows, "gen:list:k1")?.parentId).toBe("0");
    });

    it("omits the show-all row without a count", () => {
        const rows = build({
            generated: { list: { ...generatedRows("children"), showAllCount: null } }
        });
        expect(byId(rows, "all:list")).toBeUndefined();
    });

    it("hides generated rows when not shown", () => {
        const rows = build({
            generated: { list: generatedRows("children") },
            showGenerated: false
        });
        expect(rows.some(row => row.data?.kind !== "node")).toBe(false);
    });

    it("keeps only filtered ids", () => {
        const rows = build({ filterIds: new Set(["b", "b1"]) });
        expect(rows.map(row => row.id)).toEqual(["b", "b1"]);
    });
});
