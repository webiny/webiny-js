import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { KernelInstance } from "@webiny/api-kernel-core";
import { RequestContainer } from "@webiny/api-kernel-core";
import { WcpLicenseLoader } from "@webiny/api-core/features/wcp/WcpLicenseLoader.js";
import {
    ApiCoreStorageOperationsFactory,
    registerApiCoreStorageOperations,
    RequestStorage,
    TenancyStorageOperationsFactory
} from "@webiny/api-core";
import type { ApiCoreStorageOperations } from "@webiny/api-core/types/core.js";
import type { Tenant, TenancyStorageOperations } from "@webiny/api-core/types/tenancy.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import {
    TenantScopeRegistration,
    TenantScopes
} from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { TenantStorages } from "@webiny/api-core/features/tenancy/TenantStorages/TenantStorages.js";
import { GetTenantByIdUseCase } from "@webiny/api-core/features/tenancy/GetTenantById/index.js";
import { BuildParam, BuildParams } from "@webiny/api-core/features/buildParams/index.js";
import { BuildParamsFeature } from "@webiny/api-core/features/buildParams/feature.js";
import { AiSdkToolHandler, AiSdkToolHandlerResolver } from "@webiny/api-core/features/ai/index.js";
import { createRegisterBuildParamPlugin } from "@webiny/handler";
import {
    registerApiRequestStack,
    registerApiRequestStackInOneContainer
} from "~/registerApiRequestStack.js";
import { registerRootBuildParams } from "~/buildParams/registerRootBuildParams.js";

// Registration only: nothing here runs a storage operation.
const tenancyStorageOperations = {} as unknown as TenancyStorageOperations;
const storageOperations = {
    usersStorageOperations: {},
    tenancyStorageOperations,
    securityStorageOperations: {},
    keyValueStorageOperations: {}
} as unknown as ApiCoreStorageOperations;

/**
 * A root with the build params' reader, as the transport registers it (`registerRootBuildParams`),
 * the deploy's storages, as `TenantScopesRootFeature` registers them, and the tenant registry's
 * storage, as a storage adapter registers it.
 */
const createRoot = () => {
    const root = new Container();
    BuildParamsFeature.register(root);
    root.register(TenantStorages).inSingletonScope();
    root.registerInstance(TenancyStorageOperationsFactory, {
        create: () => tenancyStorageOperations
    });
    return root;
};

const acme: Tenant = {
    id: "acme",
    name: "Acme",
    description: "",
    status: "enabled",
    isInstalled: true,
    settings: {},
    tags: [],
    parent: "root",
    createdOn: "2026-01-01T00:00:00.000Z",
    savedOn: "2026-01-01T00:00:00.000Z"
};

/** A request's container, as the event handler builds it: it is its own `RequestContainer`. */
const createRequest = (root: Container) => {
    const request = root.createChildContainer();
    request.registerInstance(RequestContainer, request);
    return request;
};

describe("registerApiRequestStack", () => {
    it("registers only the tenant-neutral part in the request container", async () => {
        const root = createRoot();
        registerApiCoreStorageOperations(root, storageOperations);

        const request = createRequest(root);
        await registerApiRequestStack(request, { extensions: () => [] });

        // The scopes. No tenant registry: the request's tenant is read in root's scope.
        expect(request.resolve(TenantScopes)).toBeTruthy();
        expect(() => request.resolve(GetTenantByIdUseCase)).toThrow(
            "No registration found for Tenancy/GetTenantByIdUseCase"
        );
        // Nothing tenant-specific.
        expect(() => request.resolve(TenantContext)).toThrow(
            "No registration found for TenantContext"
        );
    });

    it("loads the license in the name of the kernel, so its requests share one fetch", async () => {
        const root = createRoot();
        registerApiCoreStorageOperations(root, storageOperations);
        const kernel = { id: Symbol("Kernel") };
        root.registerInstance(KernelInstance, kernel);
        const load = vi.spyOn(WcpLicenseLoader, "load");

        await registerApiRequestStack(createRequest(root), { extensions: () => [] });
        await registerApiRequestStack(createRequest(root), { extensions: () => [] });

        expect(load.mock.calls).toEqual([
            [undefined, kernel],
            [undefined, kernel]
        ]);
        expect(load.mock.calls[1][1]).toBe(kernel);
        load.mockRestore();
    });

    it("registers every RequestStorage in each tenant scope before any feature", async () => {
        const root = createRoot();
        const registeredIn: Container[] = [];
        const storages = ["core", "login"].map(name => {
            const storage: RequestStorage.Interface = {
                register(container) {
                    registeredIn.push(container);
                    if (name === "core") {
                        // `ApiCoreFeature` resolves it while it registers, so it must come first.
                        registerApiCoreStorageOperations(container, storageOperations);
                    }
                }
            };
            return storage;
        });
        for (const storage of storages) {
            root.registerInstance(RequestStorage, storage);
        }

        const request = createRequest(root);
        await registerApiRequestStack(request, { extensions: () => [] });
        expect(registeredIn).toEqual([]);

        // The default storage's backend registers them, when `TenantScopes` builds a scope.
        const scope = await request.resolve(TenantScopes).withTenant(acme, async scope => {
            return scope.resolve(RequestContainer);
        });

        expect(registeredIn).toEqual([scope, scope]);
        expect(
            scope
                .resolve(ApiCoreStorageOperationsFactory)
                .create({ scopeTenant: { getId: () => "root" } })
        ).toBe(storageOperations);
        expect(() => request.resolve(ApiCoreStorageOperationsFactory)).toThrow();
    });

    // A test's storage, in the root: no RequestStorage.
    it("builds a tenant scope on the root's storage when no RequestStorage is registered", async () => {
        const root = createRoot();
        registerApiCoreStorageOperations(root, storageOperations);

        const request = createRequest(root);
        await registerApiRequestStack(request, { extensions: () => [] });
        const scope = request.createChildContainer();
        await request.resolve(TenantScopeRegistration).register(scope);

        expect(scope.resolveAll(RequestStorage)).toEqual([]);
        expect(
            scope
                .resolve(ApiCoreStorageOperationsFactory)
                .create({ scopeTenant: { getId: () => "root" } })
        ).toBe(storageOperations);
    });

    it("reads the build params from the root in every request and tenant scope", async () => {
        const root = new Container();
        root.registerInstance(TenancyStorageOperationsFactory, {
            create: () => tenancyStorageOperations
        });
        registerApiCoreStorageOperations(root, storageOperations);
        const extensions = () => [
            createRegisterBuildParamPlugin(ctx => {
                ctx.container.registerInstance(BuildParam, { key: "Probe", value: "deployed" });
            })
        ];
        const fromRoot = await registerRootBuildParams(root, extensions());
        expect(fromRoot.get("Probe")).toBe("deployed");

        const request = createRequest(root);
        await registerApiRequestStack(request, { extensions });
        const scope = request.createChildContainer();
        await request.resolve(TenantScopeRegistration).register(scope);

        // Registered once, in the root: neither the request nor its scope adds its own.
        expect(scope.resolveAll(BuildParam)).toHaveLength(1);
        expect(scope.resolve(BuildParams).get("Probe")).toBe("deployed");
    });

    it("builds an AI tool's handler from the tenant scope's container", async () => {
        const root = createRoot();
        registerApiCoreStorageOperations(root, storageOperations);

        class TenantIdHandlerImpl implements AiSdkToolHandler.Interface {
            public constructor(private readonly tenantContext: TenantContext.Interface) {}

            public async execute() {
                return this.tenantContext.getTenant().id;
            }
        }
        const TenantIdHandler = AiSdkToolHandler.createImplementation({
            implementation: TenantIdHandlerImpl,
            dependencies: [TenantContext]
        });

        const request = createRequest(root);
        await registerApiRequestStack(request, { extensions: () => [] });
        const tenantId = await request.resolve(TenantScopes).withTenant(acme, scope => {
            return scope.resolve(AiSdkToolHandlerResolver).resolve(TenantIdHandler).execute({});
        });

        expect(tenantId).toBe("acme");
    });

    // The SQL schema setup: everything a request has, without a tenant.
    it("registers both parts in one container for work outside a request", async () => {
        const root = createRoot();
        registerApiCoreStorageOperations(root, storageOperations);

        const container = root.createChildContainer();
        await registerApiRequestStackInOneContainer(container, { extensions: () => [] });

        expect(container.resolve(GetTenantByIdUseCase)).toBeTruthy();
        expect(container.resolve(TenantContext)).toBeTruthy();
    });
});
