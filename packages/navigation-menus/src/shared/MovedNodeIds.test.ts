import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { MovedNodeIds } from "./MovedNodeIds.js";
import type { MovableNode } from "./MovedNodeIds.js";

const node = (
    id: string,
    children: MovableNode[] = [],
    excludedFromSync?: boolean
): MovableNode => {
    return { id, children, excludedFromSync };
};

const flat = (...ids: string[]): MovableNode[] => ids.map(id => node(id));

describe("MovedNodeIds", () => {
    it("reports only the moved node when it moves down two places", () => {
        const moved = MovedNodeIds.between(
            flat("B", "C", "A", "D", "E"),
            flat("A", "B", "C", "D", "E")
        );
        expect([...moved]).toEqual(["A"]);
    });

    it("reports only the moved node when it moves down one place", () => {
        const moved = MovedNodeIds.between(
            flat("A", "B", "D", "C", "E"),
            flat("A", "B", "C", "D", "E")
        );
        expect([...moved]).toEqual(["C"]);
    });

    it("reports the neighbour when a node moves up one place", () => {
        const moved = MovedNodeIds.between(
            flat("A", "C", "B", "D", "E"),
            flat("A", "B", "C", "D", "E")
        );
        expect([...moved]).toEqual(["B"]);
    });

    it("reports one node of a swapped pair", () => {
        const moved = MovedNodeIds.between(flat("B", "A"), flat("A", "B"));
        expect(moved.size).toBe(1);
    });

    it("reports a node whose parent changed", () => {
        const previous = [node("P", [node("X")]), node("Q")];
        const tree = [node("P"), node("Q", [node("X")])];
        expect([...MovedNodeIds.between(tree, previous)]).toEqual(["X"]);
    });

    it("reports nothing for a new node or its neighbours", () => {
        const moved = MovedNodeIds.between(flat("A", "N", "B"), flat("A", "B"));
        expect(moved.size).toBe(0);
    });

    it("reports nothing for a deleted node or its neighbours", () => {
        const moved = MovedNodeIds.between(flat("A", "C"), flat("A", "B", "C"));
        expect(moved.size).toBe(0);
    });

    it("ignores a node that was a tombstone in the previous tree", () => {
        const previous = [node("A"), node("B", [], true), node("C")];
        const moved = MovedNodeIds.between(flat("B", "A", "C"), previous);
        expect(moved.has("B")).toBe(false);
    });
});
