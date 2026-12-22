import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { MenuTree } from "~/api/domain/MenuTree.js";
import { MenuTreeHash } from "~/api/domain/MenuTreeHash.js";

const node = (id: string, children: NavigationMenuNode[] = [], data = {}): NavigationMenuNode => ({
    id,
    type: "external",
    data,
    extensions: {},
    children
});

describe("MenuTree", () => {
    it("walk reports depths 1,2,3 for a chain", () => {
        const tree = [node("a", [node("b", [node("c")])])];
        const depths: number[] = [];
        const parents: Array<string | undefined> = [];
        MenuTree.walk(tree, (n, depth, parent) => {
            depths.push(depth);
            parents.push(parent?.id);
        });
        expect(depths).toEqual([1, 2, 3]);
        expect(parents).toEqual([undefined, "a", "b"]);
    });

    it("flatten returns nodes in document order", () => {
        const tree = [node("a", [node("b", [node("c")]), node("d")]), node("e")];
        expect(MenuTree.flatten(tree).map(n => n.id)).toEqual(["a", "b", "c", "d", "e"]);
    });

    it("find finds nested nodes", () => {
        const tree = [node("a", [node("b")])];
        expect(MenuTree.find(tree, "b")?.id).toBe("b");
        expect(MenuTree.find(tree, "x")).toBeUndefined();
    });

    it("changedNodeIds returns changed data and added nodes", () => {
        const before = [node("a", [node("b", [], { url: "x" })])];
        const after = [node("a", [node("b", [], { url: "y" }), node("c")])];
        expect(MenuTree.changedNodeIds(before, after)).toEqual(["b", "c"]);
    });

    it("changedNodeIds ignores title changes, moves and key order", () => {
        const before = [node("a", [node("b", [], { x: 1, y: { p: 1, q: 2 } })])];
        const after = [{ ...node("b", [], { y: { q: 2, p: 1 }, x: 1 }), title: "New" }, node("a")];
        expect(MenuTree.changedNodeIds(before, after)).toEqual([]);
    });

    it("target titles are dropped for comparisons and kept for language copies", () => {
        const plain = [node("a", [node("b", [node("c")])])];
        const titled: NavigationMenuNode[] = [
            {
                ...node("a", [{ ...node("b", [{ ...node("c"), targetTitle: "C" }]) }]),
                targetTitle: "A"
            }
        ];

        expect(MenuTree.withoutTargetTitles(titled)).toStrictEqual(plain);
        expect(MenuTree.toSourceTree(titled)).toEqual(titled);
        expect(MenuTreeHash.from(titled).toString()).toBe(MenuTreeHash.from(plain).toString());
    });
});
