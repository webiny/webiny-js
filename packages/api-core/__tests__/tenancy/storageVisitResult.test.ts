import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { StorageVisitResult } from "~/domain/tenancy/StorageVisitResult.js";

const down = new Error("The storage is down.");
const lost = new Error("The record of a tenant names no storage.");

describe("StorageVisitResult", () => {
    const visited = StorageVisitResult.create({
        storageIds: ["used", "down", "empty"],
        results: new Map([["used", 1]]),
        failures: new Map([["down", down]]),
        unplaced: [lost]
    });

    it("tells a storage without tenants from one that failed or wasn't asked for", () => {
        expect(visited.hasNoTenants("empty")).toBe(true);
        for (const id of ["used", "down", "not-asked"]) {
            expect(visited.hasNoTenants(id)).toBe(false);
        }
    });

    it("has every error that makes the answers incomplete", () => {
        expect(visited.answers).toEqual([1]);
        expect(visited.errors).toEqual([down, lost]);
    });
});
