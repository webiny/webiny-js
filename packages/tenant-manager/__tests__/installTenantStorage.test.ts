import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import * as Tenancy from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStoragesImpl } from "@webiny/api-core/features/tenancy/TenantStorages/TenantStorages.js";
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
    /** The storages the deploy declares. Default: two. */
    storages?: Tenancy.TenantStorageBackend.Interface[];
    /** The storages in the records of the tenants that exist. */
    records?: Record<string, string>;
}

/** Installs the tenant `acme`, and returns what the core tenant was created with. */
const install = async (params: Params) => {
    const { parent, pickedStorage, storages = STORAGES, records = {} } = params;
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

    const updateTenant = vi.fn(async (_id: string, _input: unknown) => Result.ok(entry));

    const container = new Container();
    container.registerInstance(TenantAccess, {
        canCreate: async () => Result.ok(),
        canManageEntry: async () => Result.ok()
    } as any);
    container.registerInstance(Tenancy.TenantContext, { getTenant: () => ({ id: "root" }) } as any);
    container.registerInstance(GetTenantByIdUseCase, {
        execute: async () => Result.ok(entry)
    } as any);
    container.registerInstance(UpdateTenantUseCase, { execute: updateTenant } as any);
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
    container.registerInstance(Tenancy.TenantStorages, new TenantStoragesImpl(storages));
    container.register(CreateAndInstallTenantUseCaseImpl);

    const result = await container.resolve(CreateAndInstallTenantUseCase).execute("acme");
    return {
        result,
        createTenant,
        updateTenant,
        settings: createTenant.mock.calls[0]?.[0].settings
    };
};

describe("Tenant manager: the storage a tenant is installed on", () => {
    it("is the one root picked, and is always passed on", async () => {
        const main = await install({ parent: "root", pickedStorage: "default" });
        expect(main.settings).toEqual({ storage: "default" });

        const other = await install({ parent: "root", pickedStorage: "local-pg" });
        expect(other.settings).toEqual({ storage: "local-pg" });
    });

    it("isn't assumed when root picked none: nothing is created", async () => {
        const { result, createTenant } = await install({ parent: "root" });

        expect(result.error?.code).toBe("TenantManager/Storage/NotSelected");
        expect(result.error?.message).toBe(
            'Select a storage for tenant "acme" before installing it!'
        );
        expect(createTenant).not.toHaveBeenCalled();
    });

    it("is the deploy's only one when there is nothing to pick", async () => {
        const { settings, updateTenant } = await install({
            parent: "root",
            storages: [{ ...STORAGES[1], isDefault: true }]
        });

        expect(settings).toEqual({ storage: "local-pg" });
        expect(updateTenant).toHaveBeenCalledWith("acme", {
            status: "enabled",
            isInstalled: true
        });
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
