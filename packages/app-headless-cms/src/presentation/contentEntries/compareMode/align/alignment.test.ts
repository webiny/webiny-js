import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { anchorKey } from "./alignment.js";
import { pairAnchors } from "./alignment.js";
import { planSpacers } from "./alignment.js";
import { sideAnchorKey } from "./alignment.js";

describe("anchorKey", () => {
    const values = {
        title: "A",
        content: [
            { _id: "hero", title: "Welcome" },
            { _id: "banner", items: [{ _id: "x", text: "1" }, { text: "2" }] }
        ]
    };

    it("keeps a top level path", () => {
        expect(anchorKey(values, "title")).toBe("title");
    });

    it("replaces a list index with the item's id", () => {
        expect(anchorKey(values, "content.1")).toBe("content.#banner");
        expect(anchorKey(values, "content.0.title")).toBe("content.#hero.title");
    });

    it("replaces indexes in nested lists, and keeps one without an id", () => {
        expect(anchorKey(values, "content.1.items.0.text")).toBe("content.#banner.items.#x.text");
        expect(anchorKey(values, "content.1.items.1.text")).toBe("content.#banner.items.1.text");
    });

    it("gives a moved item the same key on both sides", () => {
        const moved = { content: [values.content[1], values.content[0]] };
        expect(anchorKey(moved, "content.1.title")).toBe(anchorKey(values, "content.0.title"));
    });
});

describe("sideAnchorKey", () => {
    const values = {
        content: [
            { _id: "hero", title: "Hi" },
            { _id: "banner", title: "Sale" }
        ]
    };
    const movedBanner = (path: string) => path === "content.1";

    it("adds the side to a moved item and to everything inside it", () => {
        expect(sideAnchorKey(values, "content.1", "current", movedBanner)).toBe(
            "content.#banner@current"
        );
        expect(sideAnchorKey(values, "content.1.title", "current", movedBanner)).toBe(
            "content.#banner.title@current"
        );
    });

    it("keeps the key of anything not in a moved item", () => {
        expect(sideAnchorKey(values, "content.0.title", "current", movedBanner)).toBe(
            "content.#hero.title"
        );
        expect(sideAnchorKey(values, "content", "current", movedBanner)).toBe("content");
    });
});

describe("pairAnchors", () => {
    it("pairs the same keys in order", () => {
        expect(pairAnchors(["a", "b", "c"], ["a", "b", "c"])).toEqual([
            [0, 0],
            [1, 1],
            [2, 2]
        ]);
    });

    it("skips keys on one side only", () => {
        expect(pairAnchors(["a", "x", "b"], ["a", "b", "y"])).toEqual([
            [0, 0],
            [2, 1]
        ]);
    });

    it("leaves out a moved key rather than crossing the other pairs", () => {
        expect(pairAnchors(["a", "b", "c", "d"], ["a", "c", "d", "b"])).toEqual([
            [0, 0],
            [2, 1],
            [3, 2]
        ]);
    });
});

describe("planSpacers", () => {
    const at = (...tops: number[]) => tops.map(top => ({ top, spacer: 0 }));

    it("adds a spacer above the higher side", () => {
        const plan = planSpacers(at(0, 100), at(0, 60), [
            [0, 0],
            [1, 1]
        ]);
        expect(plan).toEqual({ left: [0, 0], right: [0, 40] });
    });

    it("carries a spacer down to the anchors below it", () => {
        // After the right side moves down 40, its third anchor is level with the left one.
        const plan = planSpacers(at(0, 100, 200), at(0, 60, 160), [
            [0, 0],
            [1, 1],
            [2, 2]
        ]);
        expect(plan).toEqual({ left: [0, 0, 0], right: [0, 40, 0] });
    });

    it("gives each anchor in one row its own spacer", () => {
        // First and last name share a row at 100 on both sides. The left row is 8 lower.
        const plan = planSpacers(at(0, 108, 108, 200), at(0, 100, 100, 192), [
            [0, 0],
            [1, 1],
            [2, 2],
            [3, 3]
        ]);
        expect(plan).toEqual({ left: [0, 0, 0, 0], right: [0, 8, 8, 0] });
    });

    it("does not move the rows below for a spacer beside a taller anchor", () => {
        // The left row holds a 40px tall field and a 100px tall one. The short one gets a
        // spacer of 20, which fits beside the tall one, so the next row stays where it is.
        const left = [
            { top: 100, spacer: 0, height: 40 },
            { top: 100, spacer: 0, height: 100 },
            { top: 200, spacer: 0, height: 40 }
        ];
        const right = [
            { top: 120, spacer: 0, height: 40 },
            { top: 200, spacer: 0, height: 40 }
        ];
        const plan = planSpacers(left, right, [
            [0, 0],
            [2, 1]
        ]);
        expect(plan).toEqual({ left: [20, 0, 0], right: [0, 0] });
    });

    it("takes back a spacer that is no longer needed", () => {
        const left = [
            { top: 0, spacer: 0 },
            { top: 60, spacer: 40 }
        ];
        const plan = planSpacers(left, at(0, 60), [
            [0, 0],
            [1, 1]
        ]);
        expect(plan).toEqual({ left: [0, 0], right: [0, 0] });
    });

    it("lines up each pair when both sides are taller in turn", () => {
        const plan = planSpacers(at(0, 50, 200), at(0, 80, 150), [
            [0, 0],
            [1, 1],
            [2, 2]
        ]);
        // Left moves down 30 at the second pair, then right moves down 80 at the third.
        expect(plan).toEqual({ left: [0, 30, 0], right: [0, 0, 80] });
    });
});
