import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { FlaggedWalk } from "./FlaggedWalk.js";

const ORDER = ["a", "b", "c", "d", "e", "f"];

const walk = (selectedId: string | null, candidates = ["a", "c", "e", "f"]): FlaggedWalk =>
    FlaggedWalk.from({ orderedIds: ORDER, candidates, selectedId });

describe("FlaggedWalk", () => {
    it("walks next with wrapping", () => {
        expect(walk(null).next()).toBe("a");
        expect(walk("a").next()).toBe("c");
        expect(walk("f").next()).toBe("a");
    });

    it("picks the next candidate after an unflagged selection", () => {
        expect(walk("b").next()).toBe("c");
        expect(walk("d").next()).toBe("e");
    });

    it("mirrors that for previous", () => {
        expect(walk(null).previous()).toBe("f");
        expect(walk("c").previous()).toBe("a");
        expect(walk("a").previous()).toBe("f");
        expect(walk("d").previous()).toBe("c");
    });

    it("gives null without candidates", () => {
        expect(walk("a", []).next()).toBeNull();
        expect(walk("a", []).previous()).toBeNull();
        expect(walk("a", []).nextAfter()).toBeNull();
    });

    it("finds the next candidate after the selection without wrapping", () => {
        expect(walk("b").nextAfter()).toBe("c");
        expect(walk("a").nextAfter()).toBe("c");
        expect(walk("f").nextAfter()).toBeNull();
        expect(walk(null).nextAfter()).toBe("a");
    });

    it("reports the 1-based position", () => {
        expect(walk("c").position()).toEqual({ index: 2, total: 4 });
        expect(walk("b").position()).toEqual({ index: null, total: 4 });
        expect(walk(null).position()).toEqual({ index: null, total: 4 });
    });
});
