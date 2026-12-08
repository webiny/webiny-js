import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { ListCache } from "@webiny/app-admin/features/listCache/index.js";
import { ContentEntriesCacheProvider } from "@webiny/app-headless-cms/features/contentEntry/abstractions.js";
import type { CmsContentEntry } from "@webiny/app-headless-cms/types.js";
import { DisableTenantFeature } from "~/admin/DisableTenant/feature.js";
import { DisableTenantUseCase } from "~/admin/DisableTenant/abstractions.js";
import { EnableTenantFeature } from "~/admin/EnableTenant/feature.js";
import { EnableTenantUseCase } from "~/admin/EnableTenant/abstractions.js";
import { CurrentTenantGateway } from "~/admin/CurrentTenant/CurrentTenantGateway.js";
import { CurrentTenantRepository as CurrentTenantRepositoryImpl } from "~/admin/CurrentTenant/CurrentTenantRepository.js";
import { CurrentTenantRepository } from "~/admin/CurrentTenant/abstractions.js";
import { TenantStoragesGateway } from "~/admin/TenantStorages/TenantStoragesGateway.js";
import { TenantStoragesRepository as TenantStoragesRepositoryImpl } from "~/admin/TenantStorages/TenantStoragesRepository.js";
import { TenantStoragesRepository } from "~/admin/TenantStorages/abstractions.js";
import { TenantListGateway } from "~/admin/TenantSwitcher/TenantListGateway.js";
import { TenantListGateway as TenantListGatewayAbstraction } from "~/admin/TenantSwitcher/abstractions.js";

type Answer = { tenantManager?: Record<string, unknown>; error?: unknown };

const tenantEntry = (entryId: string, status: string) =>
    ({
        id: `${entryId}#0001`,
        entryId,
        values: { name: entryId, status }
    }) as unknown as CmsContentEntry;

// Answers every GraphQL request with the given `tenantManager` payload, or throws the given error.
function setup(answer: Answer) {
    const container = new Container();
    const client: MainGraphQLClient.Interface = {
        execute: async () => {
            if (answer.error) {
                throw answer.error;
            }
            return { tenantManager: answer.tenantManager } as any;
        }
    };
    container.registerInstance(MainGraphQLClient, client);

    const cache = new ListCache<CmsContentEntry>("entryId");
    cache.setItems([tenantEntry("acme", "enabled"), tenantEntry("beta", "disabled")]);
    container.registerInstance(ContentEntriesCacheProvider, { get: () => cache } as any);

    DisableTenantFeature.register(container);
    EnableTenantFeature.register(container);
    container.register(CurrentTenantGateway).inSingletonScope();
    container.register(CurrentTenantRepositoryImpl).inSingletonScope();
    container.register(TenantStoragesGateway).inSingletonScope();
    container.register(TenantStoragesRepositoryImpl).inSingletonScope();
    container.register(TenantListGateway).inSingletonScope();

    return {
        container,
        statusOf: (entryId: string) =>
            cache.getItem(item => item.entryId === entryId)?.values.status
    };
}

describe("Tenant Manager — disabling and enabling a tenant", () => {
    it("disables a tenant and shows it as disabled in the list", async () => {
        const { container, statusOf } = setup({
            tenantManager: { disableTenant: { data: true, error: null } }
        });

        const result = await container.resolve(DisableTenantUseCase).execute("acme");

        expect(result.isOk()).toBe(true);
        expect(statusOf("acme")).toBe("disabled");
    });

    it("returns the API's error with its code and data, and leaves the list as it was", async () => {
        const { container, statusOf } = setup({
            tenantManager: {
                disableTenant: {
                    data: null,
                    error: {
                        code: "TenantManager/Tenant/NotChild",
                        message: 'Tenant "acme" is not below the current tenant!',
                        data: { id: "acme" }
                    }
                }
            }
        });

        const result = await container.resolve(DisableTenantUseCase).execute("acme");

        expect(result.isFail()).toBe(true);
        const error = result.error!;
        expect(error).toBeInstanceOf(DomainError);
        expect((error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(error.is("TenantManager/Tenant/NotChild")).toBe(true);
        expect(error.is("TenantManager/Tenant/NotFound")).toBe(false);
        expect(error.message).toBe('Tenant "acme" is not below the current tenant!');
        expect(error.data).toEqual({ id: "acme" });
        expect(statusOf("acme")).toBe("enabled");
    });

    it("returns a client failure as a DomainError with the default code", async () => {
        const { container, statusOf } = setup({ error: new Error("Network error: offline") });

        const result = await container.resolve(EnableTenantUseCase).execute("beta");

        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe(DomainError.DEFAULT_CODE);
        expect(result.error!.message).toBe("Network error: offline");
        expect(statusOf("beta")).toBe("disabled");
    });
});

describe("Tenant Manager — the current tenant", () => {
    it("fails with TenantManager/Tenant/NotFound when the API answers with no tenant", async () => {
        const { container } = setup({
            tenantManager: { getCurrentTenant: { data: null, error: null } }
        });
        const repository = container.resolve(CurrentTenantRepository);

        const result = await repository.loadTenant();

        expect(result.isFail()).toBe(true);
        expect(result.error!.is("TenantManager/Tenant/NotFound")).toBe(true);
        expect(repository.getError()).toBe(result.error);
        expect(repository.getTenant()).toBeUndefined();
    });

    it("keeps the loaded tenant", async () => {
        const { container } = setup({
            tenantManager: {
                getCurrentTenant: { data: { id: "acme", values: { name: "Acme" } }, error: null }
            }
        });
        const repository = container.resolve(CurrentTenantRepository);

        const result = await repository.loadTenant();

        expect(result.isOk()).toBe(true);
        expect(result.value.id).toBe("acme");
        expect(repository.getTenant()?.id).toBe("acme");
    });
});

describe("Tenant Manager — storages and the tenant switcher's list", () => {
    it("returns the API's error from loading the storages", async () => {
        const { container } = setup({
            tenantManager: {
                listStorages: {
                    data: null,
                    error: {
                        code: "TenantManager/Storage/Disabled",
                        message: "Choosing a tenant's storage is not enabled (perTenantStorage)!"
                    }
                }
            }
        });
        const repository = container.resolve(TenantStoragesRepository);

        const result = await repository.load();

        expect(result.isFail()).toBe(true);
        expect(result.error!.is("TenantManager/Storage/Disabled")).toBe(true);
        expect(repository.getError()).toBe(result.error);
        expect(repository.isLoading()).toBe(false);
        expect(repository.getData()).toBeUndefined();
    });

    it("throws a GatewayError from the tenant list gateway", async () => {
        const { container } = setup({
            tenantManager: {
                listAccessibleTenants: {
                    data: null,
                    error: { code: "Security/Identity/NotAuthorized", message: "Not authorized!" }
                }
            }
        });

        const error = await container
            .resolve(TenantListGatewayAbstraction)
            .listTenants()
            .catch((error: unknown) => error);

        expect(error).toBeInstanceOf(GatewayError);
        expect((error as GatewayError).code).toBe("Security/Identity/NotAuthorized");
    });
});
