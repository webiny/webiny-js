import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { ListTenantsUseCase } from "~/features/tenancy/ListTenants/index.js";
import { TenantContext } from "~/features/tenancy/TenantContext/abstractions.js";
import { TenantScopes } from "~/features/tenancy/TenantScopes/abstractions.js";
import type { TenantScope } from "~/features/tenancy/TenantScopes/abstractions.js";
import { TenantStorages } from "~/features/tenancy/TenantStorages/abstractions.js";
import { TenantStorageVisitor } from "~/features/tenancy/TenantStorageVisitor/index.js";
import { TenantStorageVisitor as Implementation } from "~/features/tenancy/TenantStorageVisitor/TenantStorageVisitor.js";
import type { Tenant } from "~/types/tenancy.js";

const never = new Promise<string>(() => {});

/* One tenant on each storage. `main` is the default storage. */
const createVisitor = () => {
    const storages = ["b", "main", "a"].map(id => ({ id, isDefault: id === "main" }));
    const tenants = storages.map(({ id }) => ({ id: `on-${id}`, isInstalled: true }) as Tenant);
    const container = new Container();
    container.registerInstance(ListTenantsUseCase, {
        execute: async () => Result.ok(tenants)
    } as ListTenantsUseCase.Interface);
    container.registerInstance(TenantContext, {
        getTenant: () => tenants[1]
    } as TenantContext.Interface);
    container.registerInstance(TenantStorages, {
        list: () => storages,
        get: (id: string) => storages.find(storage => storage.id === id),
        getDefault: () => storages[1],
        isDefault: (id: string) => id === "main",
        forTenant: (tenant: Tenant) => tenant.id.replace("on-", "")
    } as unknown as TenantStorages.Interface);
    container.registerInstance(TenantScopes, {
        withTenant: async (
            _: Tenant,
            cb: (scope: TenantScope.Interface) => Promise<unknown>,
            { storage }: TenantScopes.Options
        ) => cb({ storage } as TenantScope.Interface)
    } as TenantScopes.Interface);
    container.register(Implementation);
    return container.resolve(TenantStorageVisitor);
};

describe("TenantStorageVisitor", () => {
    it("visits the storages one after another, the default one first", async () => {
        const steps: string[] = [];

        const visited = await createVisitor().visit(async ({ storage }) => {
            steps.push(`start ${storage}`);
            await new Promise(resolve => setImmediate(resolve));
            steps.push(`end ${storage}`);
            return storage;
        });

        expect(steps).toEqual(["main", "a", "b"].flatMap(id => [`start ${id}`, `end ${id}`]));
        expect(visited.value.answers).toEqual(["main", "a", "b"]);
    });

    it("waits once, not per storage, for the ones that don't answer in time", async () => {
        const startedAt = performance.now();

        const visited = await createVisitor().visit(
            async ({ storage }) => (storage === "b" ? storage : never),
            { answerWithinMs: 200 }
        );

        expect(performance.now() - startedAt).toBeLessThan(390);
        expect(visited.value.answers).toEqual(["b"]);
        expect([...visited.value.failures.keys()]).toEqual(["main", "a"]);
        expect(visited.value.failures.get("a")).toMatchObject({
            code: "Tenancy/TenantStorageVisitor/Timeout",
            data: { storage: "a" }
        });
    });

    it("keeps the order of the storages when a later one answers first", async () => {
        const delays: Record<string, number> = { main: 30, a: 15, b: 0 };

        const visited = await createVisitor().visit(
            async ({ storage }) => {
                await new Promise(resolve => setTimeout(resolve, delays[storage]));
                if (storage === "a") {
                    throw new Error("The storage is down.");
                }
                return storage;
            },
            { answerWithinMs: 5_000 }
        );

        expect(visited.value.answers).toEqual(["main", "b"]);
        expect(visited.value.failures.get("a")?.message).toBe("The storage is down.");
    });
});
