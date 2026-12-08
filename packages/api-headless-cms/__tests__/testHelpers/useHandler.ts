import { createTestHttpHandler } from "@webiny/api-kernel-core/features/testing";
import { ApiCoreFeature } from "@webiny/api-core";
import { registerApiCoreStorageOperations } from "@webiny/api-core";
import { GraphQLEngineFeature } from "@webiny/api-graphql";
import { HeadlessCmsFeature } from "~/index";
import { getStorageOps } from "@webiny/api-core/testing/environment.js";
import { createTestWcpLicense } from "@webiny/wcp/testing/createTestWcpLicense.js";
import { WcpLicenseLoader } from "@webiny/api-core/features/wcp/WcpLicenseLoader.js";
import type { ApiCoreStorageOperationsBuilder } from "@webiny/api-core/types/core.js";
import type { PermissionsArg } from "~tests/testHelpers/helpers";
import { createPermissions } from "~tests/testHelpers/helpers";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TestIdentity } from "@webiny/api-core-testing";
import { TestAuthenticator } from "@webiny/api-core-testing";
import { TestPermissions } from "@webiny/api-core-testing";
import { TestAuthorizer } from "@webiny/api-core-testing";
import { TestTenantScopesFeature } from "@webiny/api-core-testing";
import { createTenantScopedChild } from "@webiny/api-core-testing";
import { AuthTriggerHandler } from "@webiny/api-core-testing";
import { defaultIdentity } from "~tests/testHelpers/helpers";
import { processLegacyPlugins } from "~tests/testHelpers/bridgeLegacyPlugins";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NullLogger } from "@webiny/api-core/features/logger/index.js";

export interface CmsHandlerEvent {
    path: string;
    headers: {
        ["x-tenant"]: string;
        [key: string]: string;
    };
}

export type UseHandlerParams = {
    setupTenancyAndSecurityGraphQL?: boolean;
    permissions?: PermissionsArg[];
    identity?: IdentityData;
    topPlugins?: any[];
    plugins?: any[];
    bottomPlugins?: any[];
    path?: string;
};

export const useHandler = (params: UseHandlerParams = {}) => {
    const {
        identity = defaultIdentity,
        permissions,
        plugins = [],
        topPlugins = [],
        bottomPlugins = []
    } = params;
    const allPlugins = [
        ...[topPlugins].flat(Infinity as 1),
        ...[plugins].flat(Infinity as 1),
        ...[bottomPlugins].flat(Infinity as 1)
    ];

    const apiCoreStorage = getStorageOps<ApiCoreStorageOperationsBuilder>("apiCore");
    const cmsStorage = getStorageOps("cms");
    const resolvedPermissions = createPermissions(permissions);

    const capturedCtx: { value?: Record<string, any> } = {};
    let capturedThisRequest = false;

    const handler = createTestHttpHandler({
        root: container => {
            container.registerInstance(TestIdentity, identity);
            container.registerInstance(TestPermissions, { list: resolvedPermissions });
            container.register(TestAuthenticator);
            container.register(TestAuthorizer);
            container.registerDecorator(AuthTriggerHandler);
            // Each request runs in the scope of its `x-tenant` header's tenant, as in the API.
            TestTenantScopesFeature.register(container);
        },
        child: createTenantScopedChild({
            request: async container => {
                await WcpLicenseLoader.load(createTestWcpLicense());
                registerApiCoreStorageOperations(container, apiCoreStorage.storageOperations);
                container.registerInstance(Logger, new NullLogger());
                capturedThisRequest = false;
            },
            scope: async container => {
                const wcpLicense = WcpLicenseLoader.getCached();
                ApiCoreFeature.register(container, { wcpLicense, tenantScope: true });

                await processLegacyPlugins(container, cmsStorage.plugins);

                const extraCmsPlugins: any[] = [];
                for (const p of [cmsStorage.plugins].flat(Infinity as 1)) {
                    if (p && typeof (p as any).apply !== "function" && typeof p !== "function") {
                        extraCmsPlugins.push(p);
                    }
                }
                for (const plugin of allPlugins) {
                    if (typeof plugin === "function" && !plugin.prototype) {
                        await (plugin as (container: any) => void)(container);
                    } else {
                        extraCmsPlugins.push(...[plugin].flat());
                    }
                }

                HeadlessCmsFeature.register(container, {
                    type: "manage",
                    extraPlugins: extraCmsPlugins
                });
                // The request's own tenant scope: the first one the request builds.
                if (!capturedThisRequest) {
                    capturedCtx.value = { container };
                    capturedThisRequest = true;
                }
                GraphQLEngineFeature.register(container);
            }
        })
    });

    const tenant = { id: "root", name: "Root", parent: null };

    return {
        tenant,
        identity: identity || defaultIdentity,
        handler: async (_payload: CmsHandlerEvent) => {
            await handler({
                method: "POST",
                path: "/graphql",
                headers: {
                    "x-tenant": "root",
                    "content-type": "application/json",
                    authorization: "Bearer test-token"
                },
                body: { query: "{ __typename }" }
            });
            return capturedCtx.value!;
        }
    };
};
