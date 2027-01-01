import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { ChangeTenantStorageFeature } from "~/features/tenancy/ChangeTenantStorage/feature.js";
import { ChangeTenantStorageUseCase } from "~/features/tenancy/ChangeTenantStorage/index.js";
import { TenantCache } from "~/features/tenancy/shared/abstractions.js";
import { TenantCache as TenantCacheImpl } from "~/features/tenancy/shared/TenantCache.js";
import { TenancyStorageOperations } from "~/features/tenancy/shared/storageOperations.js";
import type { Tenant } from "~/types/tenancy.js";

describe("ChangeTenantStorageUseCase", () => {
    let stored: Tenant | undefined;
    let isDown: boolean;
    let cache: TenantCache.Interface;
    let changeStorage: ChangeTenantStorageUseCase.Interface;

    beforeEach(() => {
        isDown = false;
        stored = {
            id: "acme",
            name: "Acme",
            settings: { storage: "default", theme: "dark" },
            savedOn: "2026-01-01T00:00:00.000Z"
        } as unknown as Tenant;
        const operations = {
            getTenantsByIds: async () => [stored],
            updateTenant: async (tenant: Tenant) => {
                if (isDown) {
                    throw new Error("The database is offline.");
                }
                stored = tenant;
                return tenant;
            }
        } as unknown as TenancyStorageOperations.Interface;

        const container = new Container();
        cache = new TenantCacheImpl(async () => [stored!]);
        container.registerInstance(TenantCache, cache);
        container.registerInstance(TenancyStorageOperations, operations);
        ChangeTenantStorageFeature.register(container);
        changeStorage = container.resolve(ChangeTenantStorageUseCase);
    });

    it("changes only the storage, in the record as it's stored now and in the cache", async () => {
        await cache.get("acme");
        stored = { ...stored!, name: "Renamed meanwhile" };

        const changed = await changeStorage.execute({ tenantId: "acme", storage: "pg" });

        expect(changed.isOk()).toBe(true);
        expect(stored).toMatchObject({
            name: "Renamed meanwhile",
            settings: { storage: "pg", theme: "dark" }
        });
        expect(stored!.savedOn).not.toBe("2026-01-01T00:00:00.000Z");
        expect(await cache.get("acme")).toEqual(stored);
    });

    it("answers with an error when the tenant is gone, or its record can't be written", async () => {
        isDown = true;
        const failed = await changeStorage.execute({ tenantId: "acme", storage: "pg" });
        expect(failed.error.code).toBe("Tenancy/TenantStorage/NotChanged");
        expect(failed.error.message).toContain("The database is offline.");

        stored = undefined;
        const gone = await changeStorage.execute({ tenantId: "acme", storage: "pg" });
        expect(gone.error.code).toBe("Tenancy/Tenant/NotFound");
    });
});
