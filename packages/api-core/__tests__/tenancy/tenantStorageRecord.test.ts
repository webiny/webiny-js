import { beforeEach, describe, expect, it } from "vitest";
import type { Container } from "@webiny/di";
import { useGqlHandler } from "../useGqlHandler";
import { CreateTenantUseCase } from "~/features/tenancy/CreateTenant/index.js";
import { TenantBeforeCreateEventHandler } from "~/features/tenancy/CreateTenant/index.js";
import { UpdateTenantUseCase } from "~/features/tenancy/UpdateTenant/index.js";
import { ListTenantsUseCase } from "~/features/tenancy/ListTenants/index.js";
import { TenancyStorageOperations } from "~/features/tenancy/shared/storageOperations.js";
import { ApiCoreStorage } from "~/features/storageOperations/abstractions.js";
import type { Tenant, TenantSettings } from "~/types/tenancy.js";

const createdOn = "2025-01-01T00:00:00.000Z";

const oldRecord = (id: string, settings: unknown): Tenant => {
    return {
        id,
        name: id,
        description: "",
        status: "enabled",
        isInstalled: true,
        settings: settings as TenantSettings,
        tags: [],
        parent: "root",
        path: `root/${id}`,
        createdOn,
        savedOn: createdOn
    };
};

class ReplaceSettingsHandler implements TenantBeforeCreateEventHandler.Interface {
    async handle(event: TenantBeforeCreateEventHandler.Event): Promise<void> {
        const { tenant } = event.payload;
        if (tenant.id === "replaced") {
            tenant.settings = { theme: "dark" };
        }
    }
}

const ReplaceSettings = TenantBeforeCreateEventHandler.createImplementation({
    implementation: ReplaceSettingsHandler,
    dependencies: []
});

/* Runs on every storage the package is tested on. */
describe("A tenant's record names its storage", () => {
    let container: Container | undefined;

    const { install } = useGqlHandler({
        registrations: [
            (scope: Container) => {
                container = scope;
                scope.register(ReplaceSettings);
            }
        ]
    });

    const resolve = <T>(abstraction: Parameters<Container["resolve"]>[0]) => {
        return container!.resolve(abstraction) as T;
    };

    /* The storage itself, which hands records back exactly as they are stored. */
    const stored = () => {
        return resolve<ApiCoreStorage.Interface>(ApiCoreStorage).tenancyStorageOperations;
    };

    const storedSettings = async (id: string) => {
        const [tenant] = await stored().getTenantsByIds([id]);
        return tenant?.settings;
    };

    const read = async (id: string) => {
        const storage = resolve<TenancyStorageOperations.Interface>(TenancyStorageOperations);
        const [tenant] = await storage.getTenantsByIds([id]);
        return tenant;
    };

    const create = async (id: string, settings?: TenantSettings, parent = "root") => {
        const result = await resolve<CreateTenantUseCase.Interface>(CreateTenantUseCase).execute({
            id,
            name: id,
            description: "",
            tags: [],
            parent,
            settings
        });
        expect(result.isOk()).toBe(true);
        return result.value;
    };

    const update = async (id: string, data: Partial<Tenant>) => {
        const useCase = resolve<UpdateTenantUseCase.Interface>(UpdateTenantUseCase);
        const result = await useCase.execute(id, data);
        expect(result.isOk()).toBe(true);
    };

    beforeEach(async () => {
        const [response] = await install.install({ "x-tenant": "root" });
        expect(response.data.system.installSystem.error).toBeNull();
    });

    it("records the default storage for root and for a tenant created with none", async () => {
        expect(await storedSettings("root")).toEqual({ storage: "default" });

        await create("none");
        await create("empty", { storage: "", theme: "dark" });
        await create("child", undefined, "none");
        expect(await storedSettings("none")).toEqual({ storage: "default" });
        expect(await storedSettings("empty")).toEqual({ storage: "default", theme: "dark" });
        expect(await storedSettings("child")).toEqual({ storage: "default" });
    });

    it("records the storage asked for", async () => {
        const created = await create("picked", { storage: "pg-eu" });
        expect(created.settings.storage).toBe("pg-eu");
        expect(await storedSettings("picked")).toEqual({ storage: "pg-eu" });
    });

    it("records it even when a handler replaced the new tenant's settings", async () => {
        await create("replaced");
        expect(await storedSettings("replaced")).toEqual({ storage: "default", theme: "dark" });
    });

    it("keeps the recorded storage when an update replaces the settings", async () => {
        await create("acme", { storage: "pg-eu", theme: "dark" });

        await update("acme", { settings: { theme: "light" } });
        expect(await storedSettings("acme")).toEqual({ storage: "pg-eu", theme: "light" });

        await update("acme", { settings: { storage: "" } });
        expect(await storedSettings("acme")).toEqual({ storage: "pg-eu" });

        await update("acme", { settings: undefined });
        expect(await storedSettings("acme")).toEqual({ storage: "pg-eu" });
    });

    it.each([
        ["no storage", { theme: "dark" }, { theme: "dark", storage: "default" }],
        ["an empty storage", { storage: "" }, { storage: "default" }],
        ["a null storage", { storage: null }, { storage: "default" }],
        ["no settings", undefined, { storage: "default" }]
    ])("writes the storage to an old record with %s", async (_, before, after) => {
        await stored().createTenant(oldRecord("old", before));

        expect((await read("old")).settings).toEqual(after);
        expect(await storedSettings("old")).toEqual(after);

        const [record] = await stored().getTenantsByIds(["old"]);
        expect(record).toMatchObject({ name: "old", path: "root/old", savedOn: createdOn });
    });

    it("lists old records with their storage, and leaves the write to the read by id", async () => {
        const ids = ["old-1", "old-2"];
        for (const id of ids) {
            await stored().createTenant(oldRecord(id, {}));
        }

        const listed = await resolve<ListTenantsUseCase.Interface>(ListTenantsUseCase).execute({
            parent: "root"
        });
        const storages = listed.value.map(tenant => tenant.settings.storage);
        expect(storages).toEqual(["default", "default"]);
        expect(await storedSettings("old-1")).toEqual({});

        await read("old-1");
        expect(await storedSettings("old-1")).toEqual({ storage: "default" });
        expect(await storedSettings("old-2")).toEqual({});
    });

    it("never overwrites a storage recorded after the tenant was read", async () => {
        const outdated = oldRecord("raced", { theme: "dark" });
        await stored().createTenant(oldRecord("raced", { theme: "light", storage: "pg-eu" }));

        const result = await stored().recordTenantStorage(outdated, "default");

        expect(result?.settings).toEqual({ theme: "light", storage: "pg-eu" });
        expect(await storedSettings("raced")).toEqual({ theme: "light", storage: "pg-eu" });
    });

    it("keeps changes made to the record after the tenant was read", async () => {
        const outdated = oldRecord("changed", { theme: "dark" });
        await stored().createTenant({
            ...oldRecord("changed", { theme: "light" }),
            name: "Renamed"
        });

        const result = await stored().recordTenantStorage(outdated, "default");

        expect(result).toMatchObject({
            name: "Renamed",
            settings: { theme: "light", storage: "default" }
        });
    });

    it("doesn't bring back a tenant that was deleted after it was read", async () => {
        const deleted = oldRecord("deleted", {});

        expect(await stored().recordTenantStorage(deleted, "default")).toBeNull();
        expect(await stored().getTenantsByIds(["deleted"])).toEqual([]);
    });
});
