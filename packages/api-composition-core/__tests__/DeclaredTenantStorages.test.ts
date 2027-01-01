import { describe, expect, it } from "vitest";
import { DeclaredTenantStorages } from "~/tenantStorages/DeclaredTenantStorages.js";

const storage = (id: string, extra: { retired?: boolean; isDefault?: boolean } = {}) => ({
    id,
    retired: false,
    isDefault: false,
    ...extra
});

const main = storage("default", { isDefault: true });

describe("DeclaredTenantStorages", () => {
    it("records every storage except the default one", () => {
        const declared = DeclaredTenantStorages.from([
            main,
            storage("eu"),
            storage("us", { retired: true })
        ]);
        expect(declared.toRecord()).toEqual({
            storages: [
                { id: "eu", retired: false },
                { id: "us", retired: true }
            ]
        });
    });

    it("finds the recorded storages that are gone and weren't retired", () => {
        const recorded = DeclaredTenantStorages.fromRecord({
            storages: [
                { id: "eu", retired: false },
                { id: "us", retired: true },
                { id: "asia", retired: false }
            ]
        });
        const declared = DeclaredTenantStorages.from([main, storage("asia")]);
        expect(declared.removedSince(recorded)).toEqual(["eu"]);
    });

    it("counts a recorded storage that became the default one as declared", () => {
        const recorded = DeclaredTenantStorages.fromRecord({
            storages: [{ id: "eu", retired: false }]
        });
        const declared = DeclaredTenantStorages.from([storage("eu", { isDefault: true })]);
        expect(declared.removedSince(recorded)).toEqual([]);
        // Its record is out of date, though: the default storage isn't recorded.
        expect(declared.equals(recorded)).toBe(false);
    });

    it("equals its own record, in any order", () => {
        const declared = DeclaredTenantStorages.from([main, storage("eu"), storage("us")]);
        const recorded = DeclaredTenantStorages.fromRecord({
            storages: [
                { id: "us", retired: false },
                { id: "eu", retired: false }
            ]
        });
        expect(declared.equals(recorded)).toBe(true);

        const retired = DeclaredTenantStorages.from([
            main,
            storage("eu", { retired: true }),
            storage("us")
        ]);
        expect(retired.equals(recorded)).toBe(false);
    });

    it("is empty when nothing was recorded", () => {
        const recorded = DeclaredTenantStorages.fromRecord(null);
        expect(DeclaredTenantStorages.from([main]).equals(recorded)).toBe(true);
        expect(DeclaredTenantStorages.from([main]).removedSince(recorded)).toEqual([]);
    });
});
