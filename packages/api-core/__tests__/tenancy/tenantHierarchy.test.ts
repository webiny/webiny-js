import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Container } from "@webiny/di";
import { useGqlHandler } from "../useGqlHandler";
import { CreateTenantUseCase } from "~/features/tenancy/CreateTenant/index.js";
import { UpdateTenantUseCase } from "~/features/tenancy/UpdateTenant/index.js";
import { ListTenantsUseCase } from "~/features/tenancy/ListTenants/index.js";
import { GetTenantByIdUseCase } from "~/features/tenancy/GetTenantById/index.js";
import { TenancyStorageOperations } from "~/features/tenancy/shared/storageOperations.js";
import type { ListTenantsParams } from "~/types/tenancy.js";
import type { Tenant } from "~/types/tenancy.js";

/*
 * The tenant hierarchy lives in the catalog: every tenant's `parent` (the tenant that created it)
 * and `path` (its ancestors and itself, root first). Runs on every storage the package is tested on.
 */
describe("Tenant hierarchy", () => {
    let container: Container | undefined;

    const { install } = useGqlHandler({
        registrations: [
            (scope: Container) => {
                container = scope;
            }
        ]
    });

    const resolve = <T>(abstraction: Parameters<Container["resolve"]>[0]) => {
        return container!.resolve(abstraction) as T;
    };

    const create = async (id: string, parent: string) => {
        const result = await resolve<CreateTenantUseCase.Interface>(CreateTenantUseCase).execute({
            id,
            name: `Tenant ${id}`,
            description: "",
            tags: [],
            parent
        });
        if (result.isFail()) {
            throw new Error(result.error.message);
        }
        return result.value;
    };

    const list = async (params?: ListTenantsParams) => {
        const result =
            await resolve<ListTenantsUseCase.Interface>(ListTenantsUseCase).execute(params);
        if (result.isFail()) {
            throw new Error(String(result.error));
        }
        return result.value.map(tenant => tenant.id).sort();
    };

    beforeEach(async () => {
        const [response] = await install.install({ "x-tenant": "root" });
        if (response.data.system.installSystem.error) {
            throw new Error(response.data.system.installSystem.error.message);
        }
        /* The captured scope is root's (the install request ran in it). */
        expect(container).toBeDefined();
    });

    it("lists a tenant's children, its descendants, and every tenant", async () => {
        await create("A", "root");
        await create("A1", "A");
        await create("A1a", "A1");
        await create("B", "root");

        expect(await list({ parent: "A" })).toEqual(["A1"]);
        expect(await list({ parent: "A", descendants: true })).toEqual(["A1", "A1a"]);
        expect(await list({ parent: "A1", descendants: true })).toEqual(["A1a"]);
        expect(await list({ parent: "root" })).toEqual(["A", "B"]);
        expect(await list({ parent: "root", descendants: true })).toEqual(["A", "A1", "A1a", "B"]);
        expect(await list()).toEqual(["A", "A1", "A1a", "B", "root"]);
        expect(await list({ parent: "A1a", descendants: true })).toEqual([]);
        expect(await list({ parent: "missing", descendants: true })).toEqual([]);
    });

    it("never returns a sibling whose id starts with the parent's id", async () => {
        await create("A", "root");
        await create("AB", "root");
        await create("A1", "A");
        await create("AB1", "AB");

        expect(await list({ parent: "A", descendants: true })).toEqual(["A1"]);
        expect(await list({ parent: "A" })).toEqual(["A1"]);
    });

    it("matches `_` and `%` in ids literally", async () => {
        await create("a_b", "root");
        await create("axb", "root");
        await create("a%c", "root");
        await create("aZc", "root");
        await create("child-1", "a_b");
        await create("child-2", "axb");
        await create("child-3", "a%c");
        await create("child-4", "aZc");

        expect(await list({ parent: "a_b", descendants: true })).toEqual(["child-1"]);
        expect(await list({ parent: "a%c", descendants: true })).toEqual(["child-3"]);
    });

    it("keeps descendants apart by case", async () => {
        await create("Acme", "root");
        await create("acme", "root");
        await create("upper", "Acme");
        await create("lower", "acme");

        expect(await list({ parent: "Acme", descendants: true })).toEqual(["upper"]);
        expect(await list({ parent: "acme", descendants: true })).toEqual(["lower"]);
    });

    it("sets the parent and path at creation, and an update changes neither", async () => {
        const a = await create("A", "root");
        const a1 = await create("A1", "A");

        expect(a).toMatchObject({ parent: "root", path: "root/A" });
        expect(a1).toMatchObject({ parent: "A", path: "root/A/A1" });

        const root =
            await resolve<GetTenantByIdUseCase.Interface>(GetTenantByIdUseCase).execute("root");
        expect(root.value).toMatchObject({ parent: null, path: "root" });

        const updated = await resolve<UpdateTenantUseCase.Interface>(UpdateTenantUseCase).execute(
            "A1",
            { name: "Renamed", parent: "root", path: "root/A1" } as Partial<Tenant>
        );
        expect(updated.isOk()).toBe(true);

        /* Read from storage, not from the cache. */
        const [stored] = await resolve<TenancyStorageOperations.Interface>(
            TenancyStorageOperations
        ).getTenantsByIds(["A1"]);
        expect(stored).toMatchObject({ name: "Renamed", parent: "A", path: "root/A/A1" });
        expect(await list({ parent: "A" })).toEqual(["A1"]);
    });

    it("refuses a new tenant whose id contains `/` or `#`, or whose parent doesn't exist", async () => {
        const createTenant = resolve<CreateTenantUseCase.Interface>(CreateTenantUseCase);
        const input = { name: "Bad", description: "", tags: [], parent: "root" };

        const withSlash = await createTenant.execute({ ...input, id: "a/b" });
        const withHash = await createTenant.execute({ ...input, id: "a#b" });
        const orphan = await createTenant.execute({ ...input, id: "orphan", parent: "nobody" });

        expect(withSlash.error?.code).toBe("Tenancy/Tenant/InvalidId");
        expect(withHash.error?.code).toBe("Tenancy/Tenant/InvalidId");
        expect(orphan.error?.code).toBe("Tenancy/Tenant/ParentNotFound");
        expect(await list()).toEqual(["root"]);
    });

    it("keys a tenant's children apart from the rest of its subtree (DynamoDB)", async context => {
        const storage = resolve<TenancyStorageOperations.Interface>(TenancyStorageOperations) as {
            getEntities?: () => {
                tenants: {
                    queryAll(params: Record<string, unknown>): Promise<{ data: Tenant }[]>;
                };
            };
        };
        const entities = storage.getEntities?.();
        if (!entities) {
            context.skip();
            return;
        }

        await create("A", "root");
        await create("A1", "A");
        await create("A1a", "A1");
        await create("AB", "root");
        await create("AB1", "AB");

        /* A direct-children query reads only the children, never the subtree below them. */
        const keyed = async (beginsWith: string) => {
            const items = await entities.tenants.queryAll({
                partitionKey: "TENANTS",
                options: { index: "GSI1", beginsWith }
            });
            return items.map(item => item.data.id).sort();
        };
        expect(await keyed("T#root#")).toEqual(["A", "AB"]);
        expect(await keyed("T#root/A#")).toEqual(["A1"]);
        expect(await keyed("T#root/A/")).toEqual(["A1a"]);
    });

    it("finds a first-level tenant stored before paths existed (DynamoDB)", async context => {
        const storage = resolve<TenancyStorageOperations.Interface>(TenancyStorageOperations) as {
            getEntities?: () => { tenants: { put(item: Record<string, unknown>): Promise<void> } };
        };
        const entities = storage.getEntities?.();
        if (!entities) {
            context.skip();
            return;
        }

        /* The record exactly as it was written before tenants had a path. */
        const createdOn = "2025-01-01T00:00:00.000Z";
        await entities.tenants.put({
            TYPE: "tenancy.tenant",
            PK: "T#legacy",
            SK: "A",
            GSI1_PK: "TENANTS",
            GSI1_SK: `T#root#${createdOn}`,
            GSI_TENANT: "legacy",
            data: {
                id: "legacy",
                name: "Legacy",
                description: "",
                status: "enabled",
                isInstalled: true,
                settings: {},
                tags: [],
                parent: "root",
                createdOn,
                savedOn: createdOn
            }
        });
        await create("legacy-child", "legacy");

        expect(await list({ parent: "root" })).toEqual(["legacy"]);
        expect(await list({ parent: "root", descendants: true })).toEqual([
            "legacy",
            "legacy-child"
        ]);
        expect(await list({ parent: "legacy" })).toEqual(["legacy-child"]);

        const [legacy] = await resolve<TenancyStorageOperations.Interface>(
            TenancyStorageOperations
        ).getTenantsByIds(["legacy"]);
        expect(legacy.path).toBe("root/legacy");
    });
});
