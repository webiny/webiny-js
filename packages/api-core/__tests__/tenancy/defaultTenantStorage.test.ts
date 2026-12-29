import { describe, expect, it } from "vitest";
import {
    createDefaultTenantStorageBackend,
    MainTenantStorageNotDefaultError,
    MultipleDefaultTenantStoragesError,
    TenantStorageNotRecordedError,
    type TenantStorageBackend
} from "~/features/tenancy/TenantStorages/index.js";
import { TenantStoragesImpl } from "~/features/tenancy/TenantStorages/TenantStorages.js";
import type { TenantSettings } from "~/types/tenancy.js";

/** `TenantStorages` alone says which storage is the default: the one marked so, whatever its id. */

const extra = (id: string): TenantStorageBackend.Interface => ({
    id,
    label: id,
    type: "postgres",
    isDefault: false,
    registerScope: () => {}
});

const flagged = (id: string) => createDefaultTenantStorageBackend({ id, type: "postgres" });
const mainStorage = () => createDefaultTenantStorageBackend({ type: "dynamodb" });

const tenant = (id: string, storage?: string) => {
    return { id, settings: { storage } as TenantSettings };
};

describe("The default storage", () => {
    it("is the one marked as it, listed first", () => {
        const storages = new TenantStoragesImpl([extra("eu"), flagged("main")]);

        expect(storages.getDefault().id).toBe("main");
        expect(storages.list().map(item => [item.id, item.isDefault])).toEqual([
            ["main", true],
            ["eu", false]
        ]);
        expect(storages.isDefault("main")).toBe(true);
        expect(storages.isDefault("eu")).toBe(false);
        // An id says nothing: no storage here is called `default`.
        expect(storages.isDefault("default")).toBe(false);
        expect(storages.get("default")).toBeUndefined();
    });

    it("is a main storage when no tenant storage is marked", () => {
        const storages = new TenantStoragesImpl([mainStorage(), extra("eu")]);

        expect(storages.getDefault()).toMatchObject({ id: "default", type: "dynamodb" });
        expect(storages.isDefault("eu")).toBe(false);
    });

    it("is the only one a tenant can be on, unless there are others", () => {
        expect(new TenantStoragesImpl([]).canMoveTenants()).toBe(false);
        expect(new TenantStoragesImpl([mainStorage()]).canMoveTenants()).toBe(false);
        expect(new TenantStoragesImpl([mainStorage(), extra("eu")]).canMoveTenants()).toBe(true);
    });

    it("can't be two storages", () => {
        expect(() => new TenantStoragesImpl([mainStorage(), flagged("main")])).toThrow(
            MultipleDefaultTenantStoragesError
        );
        expect(() => new TenantStoragesImpl([flagged("a"), flagged("b")])).toThrow(
            'Only one storage can be the default storage, but 2 are: "a", "b".'
        );
    });

    it("isn't a storage that only has a main storage's id", () => {
        expect(() => new TenantStoragesImpl([extra("default")])).toThrow(
            new MainTenantStorageNotDefaultError("default")
        );
    });
});

describe("The storage a tenant runs on", () => {
    it("is the one its record names, and root's is the default one", () => {
        const storages = new TenantStoragesImpl([extra("eu"), flagged("main")]);

        expect(storages.forTenant(tenant("acme", "eu")).toString()).toBe("eu");
        expect(storages.forTenant(tenant("acme", "eu"), "main").toString()).toBe("main");
        expect(storages.forTenant(tenant("root", "eu")).toString()).toBe("main");
        expect(storages.forTenant(tenant("root")).toString()).toBe("main");
    });

    it("is the main storage when its record names none", () => {
        const storages = new TenantStoragesImpl([mainStorage(), extra("eu")]);

        expect(storages.forTenant(tenant("acme")).toString()).toBe("default");
        expect(storages.forUnrecordedTenants()?.toString()).toBe("default");
    });

    it("is never guessed when there is no main storage", () => {
        const storages = new TenantStoragesImpl([extra("eu"), flagged("main")]);

        expect(storages.forUnrecordedTenants()).toBeNull();
        for (const storage of [undefined, ""]) {
            expect(() => storages.forTenant(tenant("acme", storage))).toThrow(
                TenantStorageNotRecordedError
            );
        }
    });
});
