import { describe, expect, it } from "vitest";
import type { EntryDiffKind } from "~/domain/contentEntry/diff/index.js";
import { findFieldChange } from "./findFieldChange.js";

const changes = new Map<string, EntryDiffKind>([
    ["title", "changed"],
    ["variants.2", "added"],
    ["hero", "changed"],
    ["blocks", "removed"],
    ["content.1", "moved"]
]);

describe("findFieldChange", () => {
    it("returns the field's own change", () => {
        expect(findFieldChange(changes, "title")).toBe("changed");
    });

    it("marks the fields of an added item and of a value that changed as a whole", () => {
        expect(findFieldChange(changes, "variants.2.sku")).toBe("added");
        expect(findFieldChange(changes, "hero.heading")).toBe("changed");
    });

    it("leaves the fields of a list that lost an item, and of a moved item, unmarked", () => {
        expect(findFieldChange(changes, "blocks.0.text")).toBeUndefined();
        expect(findFieldChange(changes, "content.1.text")).toBeUndefined();
    });

    it("does not match a path that only starts with the same letters", () => {
        expect(findFieldChange(changes, "titleSuffix")).toBeUndefined();
        expect(findFieldChange(changes, "variants.20.sku")).toBeUndefined();
    });
});
