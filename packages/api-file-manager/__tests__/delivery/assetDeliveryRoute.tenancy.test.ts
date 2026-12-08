import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { Container } from "@webiny/di";
import { RequestContainer } from "@webiny/api-kernel-core";
import { invokeHttpRoute } from "@webiny/api-kernel-core";
import type { HttpRouteHandler } from "@webiny/api-kernel-core";
import type { IHttpRequest } from "@webiny/api-kernel-core";
import { TenancyFeature } from "@webiny/api-core/features/tenancy/TenancyFeature.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import type { TenancyStorageOperations as ITenancyStorageOperations } from "@webiny/api-core/types/tenancy.js";
import { AssetDeliveryRoute } from "~/delivery/AssetDeliveryRoute.js";
import { Asset } from "~/delivery/AssetDelivery/Asset.js";
import { AssetRequest } from "~/delivery/AssetDelivery/AssetRequest.js";
import { AssetReply } from "~/delivery/AssetDelivery/abstractions/AssetReply.js";
import { AssetOutputStrategy } from "~/features/assetDelivery/abstractions.js";
import { AssetProcessor } from "~/features/assetDelivery/abstractions.js";
import { AssetRequestResolver } from "~/features/assetDelivery/abstractions.js";
import { AssetResolver } from "~/features/assetDelivery/abstractions.js";

const FILE_ID = "6abf7a4ba0bdfd0002220a72";

const createTenant = (id: string, parent: string | null): Tenant => {
    return {
        id,
        name: id,
        parent,
        isInstalled: true,
        createdOn: new Date().toISOString(),
        description: "",
        settings: {},
        tags: [],
        status: "enabled",
        savedOn: new Date().toISOString()
    };
};

class MockTenancyStorageOperations implements ITenancyStorageOperations {
    private tenants = new Map<string, Tenant>([
        ["root", createTenant("root", null)],
        ["sub", createTenant("sub", "root")]
    ]);

    async getTenantById(id: string): Promise<Tenant | null> {
        return this.tenants.get(id) || null;
    }

    async getTenantsByIds(ids: readonly string[]): Promise<Tenant[]> {
        return ids.map(id => this.tenants.get(id)!);
    }

    async listTenants(): Promise<Tenant[]> {
        return Array.from(this.tenants.values());
    }

    async createTenant(tenant: Tenant): Promise<Tenant> {
        this.tenants.set(tenant.id, tenant);
        return tenant;
    }

    async updateTenant(tenant: Tenant): Promise<Tenant> {
        this.tenants.set(tenant.id, tenant);
        return tenant;
    }

    async deleteTenant(id: string): Promise<void> {
        this.tenants.delete(id);
    }
}

const request: IHttpRequest = {
    method: "GET",
    path: `/files/${FILE_ID}/image.png`,
    headers: {},
    query: { original: "" },
    pathParameters: {},
    body: null
};

describe("AssetDeliveryRoute - tenancy", () => {
    let tenantContext: TenantContext.Interface;
    let route: HttpRouteHandler.Interface;
    let assetTenant: string;
    let processorError: Error | undefined;
    let tenantsSeenByProcessor: string[];
    let tenantsSeenByOutput: string[];

    // The processor and output strategy of a container: they record the tenant they belong to.
    const registerDelivery = (container: Container, tenant: string) => {
        container.registerInstance(AssetProcessor, {
            process: async (_, asset) => {
                tenantsSeenByProcessor.push(tenant);
                if (processorError) {
                    throw processorError;
                }
                return asset;
            }
        });
        container.registerInstance(AssetOutputStrategy, {
            output: async () => {
                tenantsSeenByOutput.push(tenant);
                return new AssetReply({ code: 200, body: () => Buffer.from("image") });
            }
        });
    };

    beforeEach(() => {
        const container = new Container();
        container.registerInstance(RequestContainer, container);
        TenancyFeature.register(container, new MockTenancyStorageOperations());

        tenantContext = container.resolve(TenantContext);
        // Asset delivery requests carry no tenant header, so they run in the root tenant.
        tenantContext.setTenant(createTenant("root", null));

        assetTenant = "sub";
        processorError = undefined;
        tenantsSeenByProcessor = [];
        tenantsSeenByOutput = [];

        // Each tenant's scope is a child container with its own processor and output strategy.
        const tenantScopes: Pick<TenantScopes.Interface, "withTenant"> = {
            withTenant: async (tenant, cb) => {
                const scope = container.createChildContainer();
                registerDelivery(scope, `${tenant.id} scope`);
                return cb({
                    tenant,
                    storage: "default",
                    resolve: abstraction => scope.resolve(abstraction),
                    resolveAll: abstraction => scope.resolveAll(abstraction)
                });
            }
        };
        container.registerInstance(TenantScopes, tenantScopes as TenantScopes.Interface);

        container.registerInstance(AssetRequestResolver, {
            resolve: async () => {
                return new AssetRequest({
                    key: `${FILE_ID}/image.png`,
                    context: { url: request.path },
                    options: { original: true }
                });
            }
        });

        // Mirrors the S3 resolver: metadata comes from the global KV store and names the tenant.
        container.registerInstance(AssetResolver, {
            resolve: async () => {
                return new Asset({
                    id: FILE_ID,
                    tenant: assetTenant,
                    key: `tenants/${assetTenant}/files/${FILE_ID}/image.png`,
                    size: 5,
                    contentType: "image/png"
                });
            }
        });

        // The request's own (root's): never used for another tenant's asset.
        registerDelivery(container, "request");

        route = container.resolveImplementation(AssetDeliveryRoute);
    });

    it("processes and outputs the asset in the scope of the tenant that owns it", async () => {
        const response = await invokeHttpRoute(route, request);

        expect(response.statusCode).toBe(200);
        expect(tenantsSeenByProcessor).toEqual(["sub scope"]);
        expect(tenantsSeenByOutput).toEqual(["sub scope"]);
        expect(tenantContext.getTenant().id).toBe("root");
    });

    it("returns 404 when the asset's tenant does not exist", async () => {
        assetTenant = "ghost";

        const response = await invokeHttpRoute(route, request);

        expect(response.statusCode).toBe(404);
        expect(tenantsSeenByProcessor).toEqual([]);
        expect(tenantContext.getTenant().id).toBe("root");
    });

    it("keeps the request in the root tenant when processing fails", async () => {
        processorError = new Error("Boom!");

        await expect(invokeHttpRoute(route, request)).rejects.toThrow("Boom!");

        expect(tenantsSeenByProcessor).toEqual(["sub scope"]);
        expect(tenantContext.getTenant().id).toBe("root");
    });
});
