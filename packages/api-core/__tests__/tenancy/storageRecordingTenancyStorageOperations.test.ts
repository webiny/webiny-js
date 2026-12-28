import { describe, expect, it, vi } from "vitest";
import { NullLogger } from "~/features/logger/index.js";
import { TenantStorageId } from "~/features/tenancy/TenantStorages/index.js";
import { StorageRecordingTenancyStorageOperations } from "~/features/tenancy/TenantStorages/StorageRecordingTenancyStorageOperations.js";
import type { Tenant, TenancyStorageOperations } from "~/types/tenancy.js";

const createStorage = (settings: Tenant["settings"]) => {
    const tenants = new Map([["acme", { id: "acme", settings } as Tenant]]);
    const recordTenantStorage = vi.fn(async (tenant: Tenant, storage: string) => {
        const stored = tenants.get(tenant.id);
        if (!stored) {
            return null;
        }
        const recorded = { ...stored, settings: { ...stored.settings, storage } };
        tenants.set(tenant.id, recorded);
        return recorded;
    });
    const storage = {
        getTenantsByIds: async () => [...tenants.values()],
        listTenants: async () => [...tenants.values()],
        recordTenantStorage
    } as unknown as TenancyStorageOperations;
    const logger = new NullLogger();
    const warn = vi.spyOn(logger, "warn");

    return {
        tenants,
        recordTenantStorage,
        warn,
        recording: new StorageRecordingTenancyStorageOperations({
            storage,
            unrecordedStorage: TenantStorageId.from("default"),
            logger
        })
    };
};

describe("Tenant records without a storage", () => {
    it("are written once, by the first read", async () => {
        const { recording, recordTenantStorage } = createStorage({});

        await recording.getTenantsByIds(["acme"]);
        await recording.getTenantsByIds(["acme"]);

        expect(recordTenantStorage).toHaveBeenCalledTimes(1);
    });

    it("are listed with their storage, without a write", async () => {
        const { recording, recordTenantStorage, tenants } = createStorage({ theme: "dark" });

        const [tenant] = await recording.listTenants();

        expect(tenant.settings).toEqual({ theme: "dark", storage: "default" });
        expect(tenants.get("acme")?.settings).toEqual({ theme: "dark" });
        expect(recordTenantStorage).not.toHaveBeenCalled();
    });

    it("aren't written when they already name a storage", async () => {
        const { recording, recordTenantStorage } = createStorage({ storage: "pg-eu" });

        const [tenant] = await recording.getTenantsByIds(["acme"]);

        expect(tenant.settings.storage).toBe("pg-eu");
        expect(recordTenantStorage).not.toHaveBeenCalled();
    });

    it("still read with their storage when the write fails, and are written by the next read", async () => {
        const { recording, recordTenantStorage, tenants, warn } = createStorage({});
        recordTenantStorage.mockRejectedValueOnce(new Error("Throttled."));

        const [tenant] = await recording.getTenantsByIds(["acme"]);
        expect(tenant.settings.storage).toBe("default");
        expect(tenants.get("acme")?.settings).toEqual({});
        expect(warn).toHaveBeenCalledTimes(1);

        await recording.getTenantsByIds(["acme"]);
        expect(tenants.get("acme")?.settings).toEqual({ storage: "default" });
    });

    it("aren't returned when the tenant was deleted meanwhile", async () => {
        const { recording, recordTenantStorage } = createStorage({});
        recordTenantStorage.mockResolvedValueOnce(null);

        expect(await recording.getTenantsByIds(["acme"])).toEqual([]);
    });
});
