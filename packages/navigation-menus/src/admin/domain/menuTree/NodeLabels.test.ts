import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { MenuTargetTitle } from "~/admin/domain/MenuBuildStatus.js";
import type { EditorNode } from "./EditorNode.js";
import { NodeLabels } from "./NodeLabels.js";

interface LabelCase {
    name: string;
    node?: Partial<EditorNode>;
    built?: Partial<MenuTargetTitle>;
    loaded?: string;
    expected: string;
}

const DATA = { pageId: "1", query: { limit: 3, where: { tag: "a" } } };

const CASES: LabelCase[] = [
    { name: "the own title first", expected: "Own" },
    { name: "the built title over a blank own title", node: { title: " " }, expected: "Built" },
    {
        name: "the built title whatever the key order and undefined keys",
        node: {
            title: "",
            data: { query: { where: { tag: "a", not: undefined }, limit: 3 }, pageId: "1" }
        },
        built: { data: { ...DATA, anchor: undefined } },
        expected: "Built"
    },
    {
        name: "the loaded title over a built title of another type",
        node: { title: "" },
        built: { type: "entry" },
        expected: "Loaded"
    },
    {
        name: "the loaded title over a built title of other data",
        node: { title: "" },
        built: { data: { ...DATA, pageId: "2" } },
        expected: "Loaded"
    },
    {
        name: "the picked title without a built and a loaded one",
        node: { title: "" },
        built: { title: "" },
        loaded: "",
        expected: "Picked"
    },
    {
        name: "the type label last",
        node: { title: undefined, targetTitle: " " },
        built: { title: " " },
        loaded: " ",
        expected: "Label page"
    }
];

describe("NodeLabels", () => {
    it.each(CASES)("gives $name", ({ node, built, loaded = "Loaded", expected }) => {
        const labels = NodeLabels.create({
            typeLabel: type => `Label ${type}`,
            built: { n: { type: "page", data: DATA, title: "Built", ...built } },
            loadedTitle: () => loaded
        });

        const label = labels.of({
            id: "n",
            type: "page",
            title: "Own",
            data: DATA,
            targetTitle: "Picked",
            extensions: {},
            children: [],
            ...node
        });

        expect(label).toBe(expected);
    });
});
