import { describe, it, expect } from "vitest";
import type { ILayoutTreeNode } from "./buildLayoutTree.js";
import { filterLayoutTree } from "./filterLayoutTree.js";

const node = (label: string, children: ILayoutTreeNode[] = []): ILayoutTreeNode => ({
    id: label,
    kind: children.length ? "object" : "field",
    label,
    focusPath: label,
    hasErrors: false,
    children
});

const labels = (nodes: ILayoutTreeNode[]): unknown[] => {
    return nodes.map(n => (n.children.length ? { [n.label]: labels(n.children) } : n.label));
};

const tree = [
    node("Title"),
    node("Slug"),
    node("Content", [
        node("Hero", [node("Title"), node("Subtitle"), node("Image")]),
        node("Banner", [node("Heading"), node("Image")])
    ])
];

describe("filterLayoutTree", () => {
    it("returns the tree unchanged for an empty or blank query", () => {
        expect(filterLayoutTree(tree, "")).toBe(tree);
        expect(filterLayoutTree(tree, "   ")).toBe(tree);
    });

    it("keeps matches at every depth, with the containers above them", () => {
        expect(labels(filterLayoutTree(tree, "title"))).toEqual([
            "Title",
            { Content: [{ Hero: ["Title", "Subtitle"] }] }
        ]);
    });

    it("ignores case and surrounding spaces", () => {
        expect(labels(filterLayoutTree(tree, "  IMAGE "))).toEqual([
            { Content: [{ Hero: ["Image"] }, { Banner: ["Image"] }] }
        ]);
    });

    it("keeps the whole subtree of a container that matches", () => {
        expect(labels(filterLayoutTree(tree, "banner"))).toEqual([
            { Content: [{ Banner: ["Heading", "Image"] }] }
        ]);
    });

    it("returns nothing when no label matches", () => {
        expect(filterLayoutTree(tree, "price")).toEqual([]);
    });
});
