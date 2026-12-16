import { describe, it, expect } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { AppInstaller } from "@webiny/api-core/features/tenancy/InstallTenant/index.js";
import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import type { TenantScope } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { KeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import { SeedTenantSettingsInstaller } from "~/api/features/SeedTenantSettings/SeedTenantSettingsInstaller.js";
import { AI_POWER_UPS_SETTINGS } from "~/api/constants.js";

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

    const tenantScopes: TenantScopes.Interface = {
        withTenant: (target, cb) => cb(scopeOf(target)),
        withRootTenant: cb => cb(scopeOf(tenant("root"))),
        withEachTenant: async (tenants, cb) => {
            const results = [];
            for (const each of tenants) {
                results.push(await cb(scopeOf(each)));
            }
            return results;
        }
    };

    const containerOf = (id: string): Container => {
        const existing = containers.get(id);
        if (existing) {
            return existing;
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
        container.registerInstance(TenantScopes, tenantScopes);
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

const rootSettings = {
    connections: { items: [{ id: "anthropic", apiKeyEncrypted: "enc:abc", apiKey: "****abc" }] },
    modelRoles: { standard: { connectionId: "anthropic", model: "claude-opus-5-5" } },
    readerPersonas: { items: [{ id: "dev", name: "Developer" }] }
};

describe("SeedTenantSettingsInstaller", () => {
    it("copies the root tenant's stored settings to the new tenant as they are", async () => {
        const { stored, install } = setup({ root: { [AI_POWER_UPS_SETTINGS]: rootSettings } });

        await install("acme");

        expect(stored.acme[AI_POWER_UPS_SETTINGS]).toEqual(rootSettings);
        expect(stored.root[AI_POWER_UPS_SETTINGS]).toEqual(rootSettings);
    });

    it("runs on every install, without being asked for", () => {
        const installer = setup().installerOf("acme");

        expect(installer.alwaysRun).toBe(true);
        expect(installer.dependsOn).toEqual([]);
    });

    it("writes nothing when root has never saved its settings", async () => {
        const { stored, install } = setup();

        await install("acme");

        expect(stored.acme).toBeUndefined();
    });

    it("keeps settings the tenant already has", async () => {
        const own = { modelRoles: { standard: { connectionId: "openai", model: "gpt" } } };
        const { stored, install } = setup({
            root: { [AI_POWER_UPS_SETTINGS]: rootSettings },
            acme: { [AI_POWER_UPS_SETTINGS]: own }
        });

        await install("acme");

        expect(stored.acme[AI_POWER_UPS_SETTINGS]).toEqual(own);
    });

    it("leaves root alone when root itself is installed", async () => {
        const { stored, install } = setup({ root: { [AI_POWER_UPS_SETTINGS]: rootSettings } });

        await install("root");

        expect(stored.root[AI_POWER_UPS_SETTINGS]).toEqual(rootSettings);
    });

    it("removes the copy on rollback, from the new tenant only", async () => {
        const { stored, install, installerOf } = setup({
            root: { [AI_POWER_UPS_SETTINGS]: rootSettings }
        });

        await install("acme");
        await installerOf("acme").uninstall(tenant("acme"));

        expect(stored.acme[AI_POWER_UPS_SETTINGS]).toBeUndefined();
        expect(stored.root[AI_POWER_UPS_SETTINGS]).toEqual(rootSettings);
    });
});
