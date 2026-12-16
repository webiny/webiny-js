import { describe, it, expect, vi } from "vitest";
import { get } from "~/utils/get.js";
import type { Entity } from "~/toolbox.js";

const fakeEntity = (item: unknown) => {
    const calls: unknown[][] = [];
    const entity = {
        get: vi.fn(async (...args: unknown[]) => {
            calls.push(args);
            return { Item: item };
        })
    } as unknown as Entity;
    return { entity, calls };
};

const keys = { PK: "T#root#KV", SK: "A" };

describe("get", () => {
    it("asks DynamoDB for a strongly consistent read when the caller opts in", async () => {
        const { entity, calls } = fakeEntity({ value: 1 });

        await get({ entity, keys, options: { consistent: true } });

        expect(calls[0]).toEqual([keys, { execute: true, consistent: true }]);
    });

    it("keeps the eventually consistent default without options", async () => {
        const { entity, calls } = fakeEntity({ value: 1 });

        await get({ entity, keys });

        expect(calls[0]).toEqual([keys, { execute: true, consistent: undefined }]);
    });

    it("returns null when there is no item", async () => {
        const { entity } = fakeEntity(undefined);

        await expect(get({ entity, keys })).resolves.toBeNull();
    });
});
