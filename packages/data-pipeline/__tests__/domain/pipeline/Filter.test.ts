import { describe, it, expect } from "vitest";
import { Filter } from "~/index.js";

interface TestRecord {
    type: string;
    deleted?: boolean;
}

describe("Filter", () => {
    it("checks a record with its predicate", () => {
        const isFoo = Filter.create<TestRecord>(record => record.type === "foo");

        expect(isFoo.check({ type: "foo" })).toBe(true);
        expect(isFoo.check({ type: "bar" })).toBe(false);
    });

    it("preserves the predicate's logic exactly", () => {
        const notDeleted = Filter.create<TestRecord>(record => !record.deleted);

        expect(notDeleted.check({ type: "x", deleted: false })).toBe(true);
        expect(notDeleted.check({ type: "x", deleted: true })).toBe(false);
        expect(notDeleted.check({ type: "x" })).toBe(true);
    });
});
