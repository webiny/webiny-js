import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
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
            adoptHandledAt: undefined,
            systemWrites: {}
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
            adoptHandledAt: undefined,
            systemWrites: {}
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

    it("merges a system write into the stored map and replaces the entry of the same revision", async () => {
        const syncStates = await setup();
        await syncStates.update("menu-eeeeee", {
            systemWrite: { revisionId: "menu-eeeeee#0001", savedOn: "2026-01-01T00:00:00.000Z" }
        });
        await syncStates.update("menu-eeeeee", {
            systemSavedOn: "2026-01-02T00:00:00.000Z",
            systemWrite: { revisionId: "menu-eeeeee#0002", savedOn: "2026-01-02T00:00:00.000Z" }
        });
        await syncStates.update("menu-eeeeee", {
            systemWrite: { revisionId: "menu-eeeeee#0001", savedOn: "2026-01-03T00:00:00.000Z" }
        });
        await syncStates.update("menu-eeeeee", { pendingStamp: "stamp-1" });

        const stored = await syncStates.getMany(["menu-eeeeee"]);
        expect(stored.value?.[0].systemWrites).toEqual({
            "menu-eeeeee#0001": "2026-01-03T00:00:00.000Z",
            "menu-eeeeee#0002": "2026-01-02T00:00:00.000Z"
        });
        expect(stored.value?.[0].systemSavedOn).toBe("2026-01-02T00:00:00.000Z");
    });

    it("keeps the 50 newest system writes by savedOn", async () => {
        const syncStates = await setup();
        const start = Date.UTC(2026, 0, 1);
        const savedOnOf = (day: number) => new Date(start + day * 86_400_000).toISOString();
        const revisionIdOf = (day: number) => `menu-ffffff#${String(day).padStart(4, "0")}`;
        // Days 2 to 51 fill the map.
        for (let day = 2; day <= 51; day++) {
            await syncStates.update("menu-ffffff", {
                systemWrite: { revisionId: revisionIdOf(day), savedOn: savedOnOf(day) }
            });
        }
        const full = await syncStates.getMany(["menu-ffffff"]);
        expect(Object.keys(full.value![0].systemWrites)).toHaveLength(50);

        // An older write than every stored one is dropped.
        await syncStates.update("menu-ffffff", {
            systemWrite: { revisionId: revisionIdOf(1), savedOn: savedOnOf(1) }
        });
        // A newer write drops the oldest stored one.
        await syncStates.update("menu-ffffff", {
            systemWrite: { revisionId: revisionIdOf(52), savedOn: savedOnOf(52) }
        });

        const stored = await syncStates.getMany(["menu-ffffff"]);
        const systemWrites = stored.value![0].systemWrites;
        expect(Object.keys(systemWrites)).toHaveLength(50);
        expect(Object.hasOwn(systemWrites, revisionIdOf(1))).toBe(false);
        expect(Object.hasOwn(systemWrites, revisionIdOf(2))).toBe(false);
        expect(systemWrites[revisionIdOf(3)]).toBe(savedOnOf(3));
        expect(systemWrites[revisionIdOf(52)]).toBe(savedOnOf(52));
    });
});

describe("SyncStateRepository.updateMany", () => {
    it("patches every stored state and keeps their untouched fields", async () => {
        const syncStates = await setup();
        await syncStates.update("menu-gggggg", {
            systemWatchIds: ["wbPage:7"],
            lastSyncedSourceHash: "hash-7"
        });
        await syncStates.update("menu-hhhhhh", {
            systemWatchIds: ["wbPage:8"],
            pendingStamp: "stamp-8"
        });

        const result = await syncStates.updateMany(["menu-gggggg", "menu-hhhhhh"], {
            systemWatchIds: []
        });

        expect(result.isOk()).toBe(true);
        const stored = await syncStates.getMany(["menu-gggggg", "menu-hhhhhh"]);
        const storedById = new Map(stored.value?.map(state => [state.menuId, state]));
        expect(storedById.get("menu-gggggg")).toMatchObject({
            systemWatchIds: [],
            lastSyncedSourceHash: "hash-7"
        });
        expect(storedById.get("menu-hhhhhh")).toMatchObject({
            systemWatchIds: [],
            pendingStamp: "stamp-8"
        });
    });

    it("creates the missing states", async () => {
        const syncStates = await setup();
        await syncStates.update("menu-iiiiii", { systemWatchIds: ["wbPage:9"] });

        const result = await syncStates.updateMany(["menu-iiiiii", "menu-jjjjjj"], {
            pendingStamp: "stamp-9"
        });

        expect(result.isOk()).toBe(true);
        const stored = await syncStates.getMany(["menu-iiiiii", "menu-jjjjjj"]);
        const storedById = new Map(stored.value?.map(state => [state.menuId, state]));
        expect(storedById.get("menu-iiiiii")).toMatchObject({
            systemWatchIds: ["wbPage:9"],
            pendingStamp: "stamp-9"
        });
        expect(storedById.get("menu-jjjjjj")).toMatchObject({
            systemWatchIds: [],
            pendingStamp: "stamp-9"
        });
    });

    it("does nothing for no menu ids", async () => {
        const syncStates = await setup();

        const result = await syncStates.updateMany([], { systemWatchIds: [] });

        expect(result.isOk()).toBe(true);
    });
});
