import { describe, it, expect } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { AppInstaller } from "@webiny/api-core/features/tenancy/InstallTenant/index.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import type { TenantScope } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { KeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import { SeedTenantSettingsInstaller } from "./SeedTenantSettingsInstaller.js";
import { FRONTEND_SETTINGS_KEY } from "~/shared/constants.js";

const tenant = (id: string) => ({ id, name: id }) as Tenant;

/**
 * One record per tenant, and one container per tenant, as each tenant scope is: its key-value store
 * reads and writes that tenant's records only, so a read through the wrong tenant's store finds the
 * wrong tenant's data.
 */
function setup(stored: Record<string, Record<string, any>> = {}) {
    const containers = new Map<string, Container>();

    const scopeOf = (target: Tenant): TenantScope.Interface => {
        const container = containerOf(target.id);
        return {
            tenant: target,
            storage: "default",
            resolve: abstraction => container.resolve(abstraction),
            resolveAll: abstraction => container.resolveAll(abstraction)
        };
    };

    const containerOf = (id: string): Container => {
        const existing = containers.get(id);
        if (existing) {
            return existing;
        }

        class FakeTenantContext implements TenantContext.Interface {
            setTenant() {}
            getTenant() {
                return tenant(id);
            }
            async withRootTenant<T>(cb: (t: Tenant, scope: TenantScope.Interface) => T) {
                return cb(tenant("root"), scopeOf(tenant("root")));
            }
            async withEachTenant<T>(
                tenants: Tenant[],
                cb: (t: Tenant, scope: TenantScope.Interface) => Promise<T>
            ) {
                const results: T[] = [];
                for (const each of tenants) {
                    results.push(await this.withTenant(each, cb));
                }
                return results;
            }
            async withTenant<T>(
                next: Tenant,
                cb: (t: Tenant, scope: TenantScope.Interface) => Promise<T>
            ) {
                return cb(next, scopeOf(next));
            }
        }

        class FakeKeyValueStore implements KeyValueStore.Interface {
            async get<T>(key: string) {
                return Result.ok(stored[id]?.[key] as T);
            }
            async set(key: string, value: unknown) {
                stored[id] = { ...stored[id], [key]: value };
                return Result.ok();
            }
            async delete(key: string) {
                delete stored[id]?.[key];
                return Result.ok();
            }
        }

        const container = new Container();
        container.register(
            TenantContext.createImplementation({
                implementation: FakeTenantContext,
                dependencies: []
            })
        );
        container.register(
            KeyValueStore.createImplementation({
                implementation: FakeKeyValueStore,
                dependencies: []
            })
        );
        container.register(SeedTenantSettingsInstaller);
        containers.set(id, container);
        return container;
    };

    // As InstallTenantUseCase runs installers: in the new tenant's scope.
    const installerOf = (id: string) => containerOf(id).resolve(AppInstaller);
    const install = (id: string) => installerOf(id).install(tenant(id), {});

    return { stored, install, installerOf };
}

const KEY = FRONTEND_SETTINGS_KEY;
const WB_KEY = "WebsiteBuilder/Settings";
const rootSettings = {
    domain: "https://www.example.com",
    starterKits: [{ id: "next", label: "Next.js", config: "WEBINY_API=..." }]
};

describe("Frontend SeedTenantSettingsInstaller", () => {
    it("copies root's frontend URL and starter kits to the new tenant", async () => {
        const { stored, install } = setup({ root: { [KEY]: rootSettings } });

        await install("acme");

        expect(stored.acme[KEY]).toEqual(rootSettings);
        expect(stored.root[KEY]).toEqual(rootSettings);
    });

    it("falls back to root's Website Builder preview domain", async () => {
        const { stored, install } = setup({
            root: { [WB_KEY]: { previewDomain: "https://legacy.example.com" } }
        });

        await install("acme");

        expect(stored.acme[KEY]).toEqual({ domain: "https://legacy.example.com" });
    });

    it("runs on every install, without being asked for", () => {
        const installer = setup().installerOf("acme");

        expect(installer.alwaysRun).toBe(true);
        expect(installer.dependsOn).toEqual([]);
    });

    it("writes nothing when root has no frontend URL", async () => {
        const { stored, install } = setup({ root: { [KEY]: { domain: "" } } });

        await install("acme");

        expect(stored.acme).toBeUndefined();
    });

    it("keeps a frontend URL the tenant already has", async () => {
        const own = { domain: "https://acme.example.com" };
        const { stored, install } = setup({ root: { [KEY]: rootSettings }, acme: { [KEY]: own } });

        await install("acme");

        expect(stored.acme[KEY]).toEqual(own);
    });

    it("leaves root alone when root itself is installed", async () => {
        const { stored, install } = setup({ root: { [KEY]: rootSettings } });

        await install("root");

        expect(stored.root[KEY]).toEqual(rootSettings);
    });

    it("removes the copy on rollback, from the new tenant only", async () => {
        const { stored, install, installerOf } = setup({ root: { [KEY]: rootSettings } });

        await install("acme");
        await installerOf("acme").uninstall(tenant("acme"));

        expect(stored.acme[KEY]).toBeUndefined();
        expect(stored.root[KEY]).toEqual(rootSettings);
    });
});
