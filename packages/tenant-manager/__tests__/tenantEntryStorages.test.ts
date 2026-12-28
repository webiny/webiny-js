import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import * as Tenancy from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStoragesImpl } from "@webiny/api-core/features/tenancy/TenantStorages/TenantStorages.js";
import type { CmsEntry, CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { TenantEntryStorages } from "~/api/features/TenantStorage/abstractions.js";
import TenantEntryStoragesImpl from "~/api/features/TenantStorage/TenantEntryStorages.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";

const MAIN = Tenancy.createDefaultTenantStorageBackend();
const EXTRA: Tenancy.TenantStorageBackend.Interface = {
    id: "local-pg",
    label: "Local Postgres",
    type: "postgres",
    isDefault: false,
    registerScope: () => {}
};

const TENANT_MODEL = { modelId: TENANT_MODEL_ID } as CmsModel;

const setup = (records: Record<string, string>, storages = [MAIN, EXTRA]) => {
    const getTenant = vi.fn(async (id: string) => {
        if (!records[id]) {
            return Result.fail({ type: "NOT_FOUND" });
        }
        return Result.ok({ id, settings: { storage: records[id] } });
    });
    const container = new Container();
    container.registerInstance(Tenancy.TenantStorages, new TenantStoragesImpl(storages));
    container.registerInstance(Tenancy.GetTenantByIdUseCase, { execute: getTenant } as any);
    container.register(TenantEntryStoragesImpl);
    const entryStorages = container.resolve(TenantEntryStorages);

    const storageOf = async (values: Record<string, unknown>, model = TENANT_MODEL) => {
        const entry = { entryId: "acme", values } as unknown as CmsEntry;
        const [named] = await entryStorages.nameIn(model, [entry]);
        return named.values.extensions?.storage;
    };

    const storageOfNew = async (parent?: string | null) => {
        const result = await entryStorages.forNew(parent);
        return result.isFail() ? result.error : (result.value?.toString() ?? null);
    };
    return { storageOf, storageOfNew, getTenant };
};

describe("Tenant manager: the storage a tenant's entry shows", () => {
    it("is the one in the record of an installed tenant whose entry names none", async () => {
        const { storageOf } = setup({ acme: "local-pg" });
        expect(await storageOf({ isInstalled: true, extensions: {} })).toBe("local-pg");
        expect(await storageOf({ isInstalled: true })).toBe("local-pg");
    });

    it("is the one the entry names, without reading the record", async () => {
        const { storageOf, getTenant } = setup({ acme: "local-pg" });
        const storage = await storageOf({ isInstalled: true, extensions: { storage: "default" } });
        expect(storage).toBe("default");
        expect(getTenant).not.toHaveBeenCalled();
    });

    it("is its creator's before install, when a sub-tenant created it", async () => {
        const { storageOf } = setup({ client: "local-pg" });
        expect(await storageOf({ isInstalled: false, parent: "client" })).toBe("local-pg");
    });

    it("stays empty until root picks one", async () => {
        const { storageOf, getTenant } = setup({ root: "default" });
        expect(await storageOf({ isInstalled: false, parent: "root" })).toBeUndefined();
        expect(getTenant).not.toHaveBeenCalled();
    });

    it("stays empty when the record can't be read", async () => {
        const { storageOf } = setup({});
        expect(await storageOf({ isInstalled: true })).toBeUndefined();
    });

    it("isn't there with one storage, or for another model's entries", async () => {
        const one = setup({ acme: "default" }, [MAIN]);
        expect(await one.storageOf({ isInstalled: true })).toBeUndefined();

        const { storageOf, getTenant } = setup({ acme: "local-pg" });
        const article = { modelId: "article" } as CmsModel;
        expect(await storageOf({ isInstalled: true }, article)).toBeUndefined();
        expect(getTenant).not.toHaveBeenCalled();
    });
});

describe("Tenant manager: the storage a new tenant's entry names", () => {
    it("is its creator's when a sub-tenant creates it", async () => {
        const { storageOfNew } = setup({ client: "local-pg" });
        expect(await storageOfNew("client")).toBe("local-pg");
    });

    it("is left for root to pick when root creates it", async () => {
        const { storageOfNew, getTenant } = setup({ root: "default" });
        expect(await storageOfNew("root")).toBeNull();
        expect(await storageOfNew(null)).toBeNull();
        expect(await storageOfNew()).toBeNull();
        expect(getTenant).not.toHaveBeenCalled();
    });

    it("isn't named with one storage", async () => {
        const { storageOfNew, getTenant } = setup({ client: "default" }, [MAIN]);
        expect(await storageOfNew("client")).toBeNull();
        expect(getTenant).not.toHaveBeenCalled();
    });

    it("isn't assumed when its creator doesn't exist", async () => {
        const { storageOfNew } = setup({});
        expect(await storageOfNew("gone")).toMatchObject({
            code: "TenantManager/Tenant/NotFound"
        });
    });
});
