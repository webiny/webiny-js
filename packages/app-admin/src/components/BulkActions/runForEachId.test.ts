import { describe, it, expect } from "vitest";
import { DomainError, Result } from "@webiny/feature/admin";
import { runForEachId } from "./runForEachId.js";

describe("runForEachId", () => {
    it("returns one item per id, in the order of the ids", async () => {
        const items = await runForEachId(["a", "b", "c"], async id => Result.ok(id.toUpperCase()));

        expect(items.map(item => item.id)).toEqual(["a", "b", "c"]);
        expect(items.map(item => item.result.value)).toEqual(["A", "B", "C"]);
    });

    it("keeps a failed Result as that item's result", async () => {
        const items = await runForEachId(["a", "b"], async id =>
            id === "a" ? Result.fail(new DomainError({ message: "a failed" })) : Result.ok(id)
        );

        expect(items[0].result.isFail()).toBe(true);
        expect(items[0].result.error.message).toBe("a failed");
        expect(items[1].result.value).toBe("b");
    });

    it("turns a rejected run into that item's DomainError and still runs every other id", async () => {
        const ids = Array.from({ length: 25 }, (_, index) => `id-${index}`);
        const attempted: string[] = [];

        const items = await runForEachId(ids, async id => {
            attempted.push(id);
            if (id === "id-2") {
                throw new Error("An event handler threw.");
            }
            return Result.ok(id);
        });

        expect(attempted).toHaveLength(25);
        expect(items).toHaveLength(25);
        expect(items[2].id).toBe("id-2");
        expect(items[2].result.isFail()).toBe(true);
        expect(items[2].result.error).toBeInstanceOf(DomainError);
        expect(items[2].result.error.message).toBe("An event handler threw.");
        expect(items.filter(item => item.result.isOk())).toHaveLength(24);
    });
});
