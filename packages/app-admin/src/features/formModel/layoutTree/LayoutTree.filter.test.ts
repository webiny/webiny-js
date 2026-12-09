import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { LayoutTree } from "./LayoutTree.js";
import type { ILayoutTreeNode } from "./LayoutTree.js";

const node = (label: string, children: ILayoutTreeNode[] = []): ILayoutTreeNode => ({
    id: label,
    kind: children.length ? "object" : "field",
    label,
    focusPath: label,
    hasErrors: false,
    children
});

const labels = (nodes: ILayoutTreeNode[]): unknown[] => {
    return nodes.map(n => {
        if (!n.children.length) {
            return n.label;
        }
        return { [n.label]: labels(n.children) };
    });
};

const tree = new LayoutTree([
    node("Title"),
    node("Slug"),
    node("Content", [
        node("Hero", [node("Title"), node("Subtitle"), node("Image")]),
        node("Banner", [node("Heading"), node("Image")])
    ])
]);

describe("LayoutTree.filter", () => {
    it("returns the same tree for an empty or blank query", () => {
        const empty = tree.filter("");
        const blank = tree.filter("   ");
        expect(empty).toBe(tree);
        expect(blank).toBe(tree);
    });

    it("keeps matches at every depth, with the containers above them", () => {
        const filtered = tree.filter("title");
        const names = labels(filtered.nodes);
        expect(names).toEqual(["Title", { Content: [{ Hero: ["Title", "Subtitle"] }] }]);
    });

    it("ignores case and surrounding spaces", () => {
        const filtered = tree.filter("  IMAGE ");
        const names = labels(filtered.nodes);
        expect(names).toEqual([{ Content: [{ Hero: ["Image"] }, { Banner: ["Image"] }] }]);
    });

    it("keeps the whole subtree of a container that matches", () => {
        const filtered = tree.filter("banner");
        const names = labels(filtered.nodes);
        expect(names).toEqual([{ Content: [{ Banner: ["Heading", "Image"] }] }]);
    });

    it("returns nothing when no label matches", () => {
        const filtered = tree.filter("price");
        expect(filtered.nodes).toEqual([]);
    });
});

describe("LayoutTree.findLabelMatch", () => {
    it("finds the first occurrence of a lower-case needle", () => {
        const match = LayoutTree.findLabelMatch("Meta title", "title");
        expect(match).toEqual({ start: 5, end: 10 });
    });

    it("returns null for no needle or no match", () => {
        const noNeedle = LayoutTree.findLabelMatch("Title", "");
        const noMatch = LayoutTree.findLabelMatch("Title", "slug");
        expect(noNeedle).toBeNull();
        expect(noMatch).toBeNull();
    });
});
