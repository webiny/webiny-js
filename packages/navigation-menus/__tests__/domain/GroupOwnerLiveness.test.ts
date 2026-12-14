import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Result } from "@webiny/feature/api";
import { GroupOwnerLiveness } from "~/api/domain/GroupOwnerLiveness.js";
import { OWNER_STALE_AFTER_MS } from "~/api/domain/constants.js";
import type { NavigationMenuGroupOwner } from "~/api/domain/NavigationMenuGroupOwner.js";

const now = new Date("2026-12-03T12:00:00.000Z");

const ownerOf = (patch: Partial<NavigationMenuGroupOwner>): NavigationMenuGroupOwner => ({
    groupKey: "group-aaaa",
    ownerToken: "token",
    heartbeatAt: new Date(now.getTime() - 1000).toISOString(),
    everBuilt: false,
    slugConflict: false,
    deletionsHandledAt: {},
    buildErrors: {},
    syncHandledAt: {},
    syncErrors: {},
    ...patch
});

const status = (active: boolean) => ({
    isActive: async () => active,
    listActive: async () => Result.ok(new Set<string>())
});

describe("GroupOwnerLiveness.isAlive", () => {
    it("is not alive without an owner or a token", async () => {
        expect(await GroupOwnerLiveness.isAlive(null, status(true), now)).toBe(false);
        expect(
            await GroupOwnerLiveness.isAlive(ownerOf({ ownerToken: undefined }), status(true), now)
        ).toBe(false);
    });

    it("is not alive at exactly the stale age", async () => {
        const stale = new Date(now.getTime() - OWNER_STALE_AFTER_MS).toISOString();
        expect(
            await GroupOwnerLiveness.isAlive(ownerOf({ heartbeatAt: stale }), status(true), now)
        ).toBe(false);
        const fresh = new Date(now.getTime() - OWNER_STALE_AFTER_MS + 1).toISOString();
        expect(
            await GroupOwnerLiveness.isAlive(ownerOf({ heartbeatAt: fresh }), status(true), now)
        ).toBe(true);
    });

    it("is alive without a task id", async () => {
        expect(await GroupOwnerLiveness.isAlive(ownerOf({}), status(false), now)).toBe(true);
    });

    it("follows the task status when there is a task id", async () => {
        expect(
            await GroupOwnerLiveness.isAlive(ownerOf({ buildTaskId: "t" }), status(true), now)
        ).toBe(true);
        expect(
            await GroupOwnerLiveness.isAlive(ownerOf({ buildTaskId: "t" }), status(false), now)
        ).toBe(false);
    });
});
