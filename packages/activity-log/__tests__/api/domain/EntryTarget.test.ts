import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { EntryTarget } from "~/api/domain/EntryTarget.js";

describe("EntryTarget", () => {
    it("keys a target by the entry id, without the revision suffix", () => {
        const target = EntryTarget.of({ id: "abc#0003" });

        expect(target.toTarget()).toEqual({ type: "cms-entry", id: "abc" });
        expect(target.revision).toBe("abc#0003");
    });

    it("parses a target of the type it owns", () => {
        expect(EntryTarget.parseTarget("cms-entry", "abc")).toEqual({
            type: "cms-entry",
            id: "abc"
        });
    });

    it("parses no target of any other type", () => {
        expect(EntryTarget.parseTarget("wb-page", "abc")).toBeNull();
    });
});
