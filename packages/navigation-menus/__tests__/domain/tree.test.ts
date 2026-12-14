import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { walkNodes } from "~/api/domain/tree.js";
import { flattenNodes } from "~/api/domain/tree.js";
import { findNode } from "~/api/domain/tree.js";
import { changedNodeIds } from "~/api/domain/tree.js";

const node = (id: string, children: NavigationMenuNode[] = [], data = {}): NavigationMenuNode => ({
    id,
    type: "external",
    data,
    extensions: {},
    children
});

describe("tree helpers", () => {
    it("walkNodes reports depths 1,2,3 for a chain", () => {
        const tree = [node("a", [node("b", [node("c")])])];
        const depths: number[] = [];
        const parents: Array<string | undefined> = [];
        walkNodes(tree, (n, depth, parent) => {
            depths.push(depth);
            parents.push(parent?.id);
        });
        expect(depths).toEqual([1, 2, 3]);
        expect(parents).toEqual([undefined, "a", "b"]);
    });

    it("flattenNodes returns nodes in document order", () => {
        const tree = [node("a", [node("b", [node("c")]), node("d")]), node("e")];
        expect(flattenNodes(tree).map(n => n.id)).toEqual(["a", "b", "c", "d", "e"]);
    });

    it("findNode finds nested nodes", () => {
        const tree = [node("a", [node("b")])];
        expect(findNode(tree, "b")?.id).toBe("b");
        expect(findNode(tree, "x")).toBeUndefined();
    });

    it("changedNodeIds returns changed data and added nodes", () => {
        const before = [node("a", [node("b", [], { url: "x" })])];
        const after = [node("a", [node("b", [], { url: "y" }), node("c")])];
        expect(changedNodeIds(before, after)).toEqual(["b", "c"]);
    });

    it("changedNodeIds ignores title changes, moves and key order", () => {
        const before = [node("a", [node("b", [], { x: 1, y: { p: 1, q: 2 } })])];
        const after = [{ ...node("b", [], { y: { q: 2, p: 1 }, x: 1 }), title: "New" }, node("a")];
        expect(changedNodeIds(before, after)).toEqual([]);
    });
});
