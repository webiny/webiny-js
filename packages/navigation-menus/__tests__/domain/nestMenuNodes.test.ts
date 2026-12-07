import { describe, it, expect } from "vitest";
import { nestMenuNodes } from "~/api/domain/nestMenuNodes.js";
import type { FlatMenuNode } from "~/api/domain/nestMenuNodes.js";

const flatNode = (id: string, parentId: string | null, title = id): FlatMenuNode => ({
    id,
    parentId,
    type: "testLink",
    title,
    url: `/${id}`,
    path: `/${id}`,
    generated: false,
    extensions: {}
});

describe("nestMenuNodes", () => {
    it("nests children under their parents and drops parentId", () => {
        const tree = nestMenuNodes([flatNode("a", null), flatNode("a1", "a"), flatNode("a2", "a")]);
        expect(tree).toHaveLength(1);
        expect(tree[0].children.map(n => n.id)).toEqual(["a1", "a2"]);
        expect(tree[0].children[0].children).toEqual([]);
        expect("parentId" in tree[0]).toBe(false);
        expect("parentId" in tree[0].children[0]).toBe(false);
    });

    it("keeps multiple roots in order", () => {
        const tree = nestMenuNodes([flatNode("a", null), flatNode("b", null), flatNode("a1", "a")]);
        expect(tree.map(n => n.id)).toEqual(["a", "b"]);
        expect(tree[0].children.map(n => n.id)).toEqual(["a1"]);
        expect(tree[1].children).toEqual([]);
    });

    it("nests 11 levels deep", () => {
        const flat: FlatMenuNode[] = [];
        for (let i = 0; i < 11; i++) {
            flat.push(flatNode(`n${i}`, i === 0 ? null : `n${i - 1}`));
        }
        let node = nestMenuNodes(flat)[0];
        for (let i = 1; i < 11; i++) {
            expect(node.children.map(n => n.id)).toEqual([`n${i}`]);
            node = node.children[0];
        }
        expect(node.children).toEqual([]);
    });

    it("makes a node with a missing parent a root, like the SDK", () => {
        const tree = nestMenuNodes([
            flatNode("a", null),
            flatNode("x", "ghost"),
            flatNode("x1", "x")
        ]);
        expect(tree.map(n => n.id)).toEqual(["a", "x"]);
        expect(tree[1].children.map(n => n.id)).toEqual(["x1"]);
    });

    it("ignores a repeated id: the first node wins", () => {
        const tree = nestMenuNodes([
            flatNode("a", null, "first"),
            flatNode("a", null, "second"),
            flatNode("a1", "a")
        ]);
        expect(tree).toHaveLength(1);
        expect(tree[0].title).toBe("first");
        expect(tree[0].children.map(n => n.id)).toEqual(["a1"]);
    });

    it("keeps extensions as stored", () => {
        const node = { ...flatNode("a", null), extensions: { icon: "x", weight: 2 } };
        expect(nestMenuNodes([node])[0].extensions).toEqual({ icon: "x", weight: 2 });
    });
});
