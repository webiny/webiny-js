import type { Container } from "@webiny/di";
import { createTestHttpHandler } from "@webiny/api-kernel-core/features/testing";
import { registerHttpRouteInstance } from "@webiny/api-kernel-core/features/testing";
import { ApiCoreFeature } from "@webiny/api-core";
import { GraphQLEngineFeature } from "@webiny/api-graphql";
import { WcpLicenseLoader } from "@webiny/api-core/features/wcp/WcpLicenseLoader.js";
import type { DecryptedWcpProjectLicense } from "@webiny/wcp/types.js";
import type { ILicense } from "@webiny/wcp/types.js";
import { registerApiCoreStorageOperations } from "@webiny/api-core";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NullLogger } from "@webiny/api-core/features/logger/index.js";
import { getStorageOps } from "@webiny/api-core/testing/environment.js";
import type { ApiCoreStorageOperationsBuilder } from "@webiny/api-core/types/core.js";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { AuthTriggerHandler } from "@webiny/api-core-testing";
import { RootTenantInitializer } from "@webiny/api-core-testing";
import { TestAuthenticator } from "@webiny/api-core-testing";
import { TestAuthorizer } from "@webiny/api-core-testing";
import { TestIdentity } from "@webiny/api-core-testing";
import { TestPermissions } from "@webiny/api-core-testing";
import { HeadlessCmsFeature } from "@webiny/api-headless-cms";
import { processLegacyPlugins } from "./processLegacyPlugins.js";

const ROUTE_PATH = "/activity-log-test";

export interface UseTestRequestParams {
    identity?: IdentityData;
    permissions?: { name: string; [key: string]: unknown }[];
    /** The licence requests run under. Without one, the platform's own default. */
    licence?: DecryptedWcpProjectLicense;
    /** Registrations made after the CMS, in each request's container. Where the activity log goes. */
    setup: (container: Container) => void;
}

/**
 * A live request against a real CMS on the storage backend the run was started with, with the
 * request container handed to the test.
 *
 * The callback runs inside the request rather than after it, because CMS use cases depend on what
 * only exists while a request is being handled: identity, tenant, access control. A test route
 * captures the request's container, and invoking the route runs the callback with all of it wired.
 *
 * `query` sends a GraphQL request to the same handler, so it sees whatever the setup registered.
 *
 * Each `withContainer` call is a separate request with its own container. The storage behind them
 * is shared, so what one call writes the next can read.
 */
export const useTestRequest = (params: UseTestRequestParams) => {
    const apiCoreStorage = getStorageOps<ApiCoreStorageOperationsBuilder>("apiCore");
    const cmsStorage = getStorageOps("cms");

    const identity: IdentityData = params.identity ?? {
        id: "editor-1",
        type: "admin",
        displayName: "Ada Editor"
    };

    let body: ((container: Container) => Promise<unknown>) | null = null;
    let outcome: { value?: unknown; error?: unknown } = {};

    const handler = createTestHttpHandler({
        root: container => {
            container.registerInstance(TestIdentity, identity);
            container.registerInstance(TestPermissions, {
                list: params.permissions ?? [{ name: "*" }]
            });
            container.register(TestAuthenticator);
            container.register(TestAuthorizer);
            container.registerDecorator(AuthTriggerHandler);
            container.registerDecorator(RootTenantInitializer);
        },
        child: async container => {
            let wcpLicense: ILicense | undefined;

            if (params.licence) {
                wcpLicense = await WcpLicenseLoader.load(params.licence);
            }

            registerApiCoreStorageOperations(container, apiCoreStorage.storageOperations);
            container.registerInstance(Logger, new NullLogger());
            ApiCoreFeature.register(container, { wcpLicense });
            processLegacyPlugins(container, cmsStorage.plugins);
            HeadlessCmsFeature.register(container, { type: "manage" });

            params.setup(container);

            registerHttpRouteInstance(container, {
                method: "POST",
                path: ROUTE_PATH,
                route: {
                    handle: async (_request, response) => {
                        outcome = {};
                        try {
                            outcome.value = await body!(container);
                        } catch (error) {
                            outcome.error = error;
                        }
                        return response.json({ done: true });
                    }
                }
            });

            GraphQLEngineFeature.register(container);
        }
    });

    return {
        identity,
        /** Runs the callback inside a request, with that request's container. */
        async withContainer<T>(callback: (container: Container) => Promise<T>): Promise<T> {
            body = callback;

            const response = await handler({
                method: "POST",
                path: ROUTE_PATH,
                headers: { "x-tenant": "root", "content-type": "application/json" },
                body: {}
            });

            if (outcome.error) {
                throw outcome.error;
            }

            if (response.statusCode && response.statusCode >= 400) {
                const detail = JSON.stringify(response.body);
                throw new Error(`Test route failed with ${response.statusCode}: ${detail}`);
            }

            return outcome.value as T;
        },
        /** Sends a query to the request's `/graphql`, and returns the response body. */
        async query<T = any>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
            const response = await handler({
                method: "POST",
                path: "/graphql",
                headers: { "x-tenant": "root", "content-type": "application/json" },
                body: { query, variables }
            });

            return response.body as unknown as T;
        }
    };
};
