import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { EntryKey } from "~/admin/domain/EntryKey.js";

describe("EntryKey", () => {
    it("is equal for the same entry in the same model", () => {
        const key = EntryKey.of({ modelId: "article", entryId: "abc" });
        const same = EntryKey.of({ modelId: "article", entryId: "abc" });

        expect(key.equals(same)).toBe(true);
    });

    it("tells apart another entry, and the same entry id in another model", () => {
        const key = EntryKey.of({ modelId: "article", entryId: "abc" });
        const otherEntry = EntryKey.of({ modelId: "article", entryId: "def" });
        const otherModel = EntryKey.of({ modelId: "page", entryId: "abc" });

        expect(key.equals(otherEntry)).toBe(false);
        expect(key.equals(otherModel)).toBe(false);
    });

    it("is never equal to no key", () => {
        const key = EntryKey.of({ modelId: "article", entryId: "abc" });

        expect(key.equals(null)).toBe(false);
    });

    it("reads as model and entry", () => {
        const key = EntryKey.of({ modelId: "article", entryId: "abc" });

        expect(key.toString()).toBe("article/abc");
    });
});
