import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import * as Tenancy from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStoragesImpl } from "@webiny/api-core/features/tenancy/TenantStorages/TenantStorages.js";
import { FeatureFlags } from "@webiny/api-core/features/featureFlags/abstractions.js";
import { CreateAndInstallTenantUseCase } from "~/api/features/CreateAndInstallTenant/abstractions.js";
import CreateAndInstallTenantUseCaseImpl from "~/api/features/CreateAndInstallTenant/CreateAndInstallTenantUseCase.js";
import { GetTenantByIdUseCase } from "~/api/features/GetTenantById/abstractions.js";
import { UpdateTenantUseCase } from "~/api/features/UpdateTenant/abstractions.js";
import { TenantAccess } from "~/api/features/TenantAccess/abstractions.js";
import { Tenant } from "~/shared/Tenant.js";

const STORAGES: Tenancy.TenantStorageBackend.Interface[] = [
    Tenancy.createDefaultTenantStorageBackend(),
    {
        id: "local-pg",
        label: "Local Postgres",
        type: "postgres",
        isDefault: false,
        registerScope: () => {}
    }
];

interface Params {
    parent: string;
    pickedStorage?: string;
    /** The storages in the records of the tenants that exist. */
    records?: Record<string, string>;
}

/** Installs the tenant `acme`, and returns what the core tenant was created with. */
const install = async ({ parent, pickedStorage, records = {} }: Params) => {
    const entry = Tenant.from({
        id: "acme",
        values: {
            name: "Acme",
            description: "",
            isInstalled: false,
            status: "disabled",
            parent,
            extensions: { storage: pickedStorage }
        }
    });
    const createTenant = vi.fn(async (_input: { settings?: unknown }) => Result.ok({ id: "acme" }));

    const container = new Container();
    container.registerInstance(TenantAccess, {
        canCreate: async () => Result.ok(),
        canManageEntry: async () => Result.ok()
    } as any);
    container.registerInstance(Tenancy.TenantContext, { getTenant: () => ({ id: "root" }) } as any);
    container.registerInstance(GetTenantByIdUseCase, {
        execute: async () => Result.ok(entry)
    } as any);
    container.registerInstance(UpdateTenantUseCase, {
        execute: async () => Result.ok(entry)
    } as any);
    container.registerInstance(Tenancy.GetTenantByIdUseCase, {
        execute: async (id: string) => {
            if (!records[id]) {
                return Result.fail({ type: "NOT_FOUND" });
            }
            return Result.ok({ id, settings: { storage: records[id] } });
        }
    } as any);
    container.registerInstance(Tenancy.CreateTenantUseCase, { execute: createTenant } as any);
    container.registerInstance(Tenancy.UpdateTenantUseCase, {} as any);
    container.registerInstance(Tenancy.DeleteTenantUseCase, {} as any);
    container.registerInstance(Tenancy.InstallTenantUseCase, {
        execute: async () => Result.ok()
    } as any);
    container.registerInstance(IdentityContext, {
        withoutAuthorization: <T>(cb: () => Promise<T>) => cb()
    } as any);
    container.registerInstance(Tenancy.TenantStorages, new TenantStoragesImpl(STORAGES));
    container.registerInstance(FeatureFlags, { get: () => ({ isEnabled: () => true }) } as any);
    container.register(CreateAndInstallTenantUseCaseImpl);

    const result = await container.resolve(CreateAndInstallTenantUseCase).execute("acme");
    return { result, createTenant, settings: createTenant.mock.calls[0]?.[0].settings };
};

describe("Tenant manager: the storage a tenant is installed on", () => {
    it("is always passed on, the default storage included", async () => {
        const none = await install({ parent: "root" });
        expect(none.settings).toEqual({ storage: "default" });

        const picked = await install({ parent: "root", pickedStorage: "local-pg" });
        expect(picked.settings).toEqual({ storage: "local-pg" });
    });

    it("is its creator's when a sub-tenant created it", async () => {
        const { settings } = await install({
            parent: "client",
            pickedStorage: "default",
            records: { client: "local-pg" }
        });
        expect(settings).toEqual({ storage: "local-pg" });
    });

    it("isn't assumed when its creator can't be read: nothing is created", async () => {
        const { result, createTenant } = await install({ parent: "client" });

        expect(result.error?.code).toBe("TenantManager/Tenant/Create");
        expect(result.error?.message).toBe(
            `Tenant "acme" can't be created: its parent tenant "client" doesn't exist.`
        );
        expect(createTenant).not.toHaveBeenCalled();
    });
});
