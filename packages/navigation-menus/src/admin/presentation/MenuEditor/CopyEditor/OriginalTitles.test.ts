import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import { OriginalTitles } from "./OriginalTitles.js";

const node = (id: string, extra: Partial<EditorNode> = {}): EditorNode => ({
    id,
    type: "link",
    title: `Title ${id}`,
    data: {},
    extensions: {},
    children: [],
    ...extra
});

describe("OriginalTitles", () => {
    it("answers titles and types by node id at any depth", () => {
        const tree = [
            node("a", { type: "group", children: [node("b", { children: [node("c")] })] })
        ];

        const titles = OriginalTitles.from(tree);

        expect(titles.titleOf("a")).toBe("Title a");
        expect(titles.titleOf("c")).toBe("Title c");
        expect(titles.typeOf("a")).toBe("group");
        expect(titles.typeOf("c")).toBe("link");
    });

    it("answers null for an unknown id", () => {
        const titles = OriginalTitles.from([node("a")]);

        expect(titles.titleOf("x")).toBeNull();
        expect(titles.typeOf("x")).toBeNull();
    });

    it("answers a null title for an empty or missing title, and keeps the type", () => {
        const titles = OriginalTitles.from([
            node("a", { title: "" }),
            node("b", { title: undefined })
        ]);

        expect(titles.titleOf("a")).toBeNull();
        expect(titles.titleOf("b")).toBeNull();
        expect(titles.typeOf("a")).toBe("link");
    });

    it("skips tombstones with their subtrees", () => {
        const tree = [node("a", { excludedFromSync: true, children: [node("b")] }), node("c")];

        const titles = OriginalTitles.from(tree);

        expect(titles.titleOf("a")).toBeNull();
        expect(titles.titleOf("b")).toBeNull();
        expect(titles.typeOf("a")).toBeNull();
        expect(titles.titleOf("c")).toBe("Title c");
    });

    it("answers null for everything when empty", () => {
        const titles = OriginalTitles.empty();

        expect(titles.titleOf("a")).toBeNull();
        expect(titles.typeOf("a")).toBeNull();
    });
});
