import { describe, it, expect } from "vitest";
import { useHandler } from "~tests/helpers/useHandler.js";
import { SyncStateRepository } from "~/api/features/SyncStates/abstractions.js";

const setup = async () => {
    const { container } = await useHandler().handle();
    return container.resolve(SyncStateRepository);
};

describe("SyncStateRepository.update", () => {
    it("creates a missing state", async () => {
        const syncStates = await setup();

        const result = await syncStates.update("menu-aaaaaa", { systemWatchIds: ["wbPage:1"] });

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual({
            menuId: "menu-aaaaaa",
            systemWatchIds: ["wbPage:1"],
            lastSyncedSourceHash: undefined,
            pendingStamp: undefined,
            nextStamp: undefined,
            adoptHandledAt: undefined
        });
        const stored = await syncStates.getMany(["menu-aaaaaa"]);
        expect(stored.value).toEqual([result.value]);
    });

    it("keeps untouched fields when patching a single one", async () => {
        const syncStates = await setup();
        await syncStates.update("menu-bbbbbb", {
            systemWatchIds: ["wbPage:2"],
            lastSyncedSourceHash: "hash-1"
        });

        const result = await syncStates.update("menu-bbbbbb", { pendingStamp: "stamp-1" });

        expect(result.isOk()).toBe(true);
        expect(result.value).toMatchObject({
            systemWatchIds: ["wbPage:2"],
            lastSyncedSourceHash: "hash-1",
            pendingStamp: "stamp-1"
        });
        const stored = await syncStates.getMany(["menu-bbbbbb"]);
        expect(stored.value?.[0]).toMatchObject({
            systemWatchIds: ["wbPage:2"],
            lastSyncedSourceHash: "hash-1",
            pendingStamp: "stamp-1"
        });
    });

    it("clears a field with null and reads it back as undefined", async () => {
        const syncStates = await setup();
        await syncStates.update("menu-cccccc", {
            systemWatchIds: ["wbPage:3"],
            pendingStamp: "stamp-1",
            nextStamp: "stamp-2",
            adoptHandledAt: "2026-01-01T00:00:00.000Z"
        });

        const result = await syncStates.update("menu-cccccc", {
            pendingStamp: null,
            adoptHandledAt: null
        });

        expect(result.isOk()).toBe(true);
        const stored = await syncStates.getMany(["menu-cccccc"]);
        expect(stored.value?.[0]).toEqual({
            menuId: "menu-cccccc",
            systemWatchIds: ["wbPage:3"],
            lastSyncedSourceHash: undefined,
            pendingStamp: undefined,
            nextStamp: "stamp-2",
            adoptHandledAt: undefined
        });
    });

    it("stores a patch with only systemSavedOn and keeps the watch ids, null clears it", async () => {
        const syncStates = await setup();
        await syncStates.update("menu-dddddd", { systemWatchIds: ["wbPage:4"] });

        const saved = await syncStates.update("menu-dddddd", {
            systemSavedOn: "2026-01-01T00:00:00.000Z"
        });

        expect(saved.isOk()).toBe(true);
        const stored = await syncStates.getMany(["menu-dddddd"]);
        expect(stored.value?.[0]).toMatchObject({
            systemWatchIds: ["wbPage:4"],
            systemSavedOn: "2026-01-01T00:00:00.000Z"
        });

        await syncStates.update("menu-dddddd", { pendingStamp: "stamp-1" });
        const kept = await syncStates.getMany(["menu-dddddd"]);
        expect(kept.value?.[0].systemSavedOn).toBe("2026-01-01T00:00:00.000Z");

        await syncStates.update("menu-dddddd", { systemSavedOn: null });
        const cleared = await syncStates.getMany(["menu-dddddd"]);
        expect(cleared.value?.[0].systemSavedOn).toBeUndefined();
        expect(cleared.value?.[0].systemWatchIds).toEqual(["wbPage:4"]);
    });
});
