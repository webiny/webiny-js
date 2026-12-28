import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { GetTenantByIdUseCase } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorageUpdatePolicy } from "~/api/features/TenantStorage/abstractions.js";
import TenantStorageUpdatePolicyImpl from "~/api/features/TenantStorage/TenantStorageUpdatePolicy.js";

const createPolicy = (recordedStorage: string | null) => {
    const getTenant = vi.fn(async (id: string) => {
        if (!recordedStorage) {
            return Result.fail({ type: "NOT_FOUND" });
        }
        return Result.ok({ id, settings: { storage: recordedStorage } });
    });
    const container = new Container();
    container.registerInstance(GetTenantByIdUseCase, { execute: getTenant } as any);
    container.register(TenantStorageUpdatePolicyImpl);
    return { policy: container.resolve(TenantStorageUpdatePolicy), getTenant };
};

const input = (overrides: Partial<TenantStorageUpdatePolicy.Input> = {}) => {
    return {
        tenantId: "acme",
        isInstalled: true,
        stored: undefined,
        requested: undefined,
        ...overrides
    };
};

describe("Tenant manager: the storage of an installed tenant", () => {
    it("is the one in the tenant's record when its entry names none", async () => {
        const { policy } = createPolicy("local-pg");

        const same = await policy.resolve(input({ requested: "local-pg" }));
        expect(same.value?.toString()).toBe("local-pg");

        const other = await policy.resolve(input({ requested: "default" }));
        expect(other.error?.code).toBe("TenantManager/Storage/Locked");
    });

    it("is the one its entry names, without reading the record", async () => {
        const { policy, getTenant } = createPolicy("local-pg");

        const other = await policy.resolve(input({ stored: "default", requested: "local-pg" }));

        expect(other.error?.code).toBe("TenantManager/Storage/Locked");
        expect(getTenant).not.toHaveBeenCalled();
    });

    it("can still be named when the tenant has no record, so no data on any storage", async () => {
        const { policy } = createPolicy(null);

        const result = await policy.resolve(input({ requested: "local-pg" }));

        expect(result.value?.toString()).toBe("local-pg");
    });

    it("can change until the tenant is installed", async () => {
        const { policy } = createPolicy("local-pg");

        const result = await policy.resolve(
            input({ isInstalled: false, stored: "local-pg", requested: "default" })
        );

        expect(result.value?.toString()).toBe("default");
    });
});
