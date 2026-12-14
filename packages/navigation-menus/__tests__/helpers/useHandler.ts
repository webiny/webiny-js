import { createTestHttpHandler } from "@webiny/api-kernel-core/features/testing";
import { ApiCoreFeature } from "@webiny/api-core";
import { registerApiCoreStorageOperations } from "@webiny/api-core";
import { HeadlessCmsFeature } from "@webiny/api-headless-cms";
import { GraphQLEngineFeature } from "@webiny/api-graphql";
import { WcpLicenseLoader } from "@webiny/api-core/features/wcp/WcpLicenseLoader.js";
import { createTestWcpLicense } from "@webiny/wcp/testing/createTestWcpLicense.js";
import { getStorageOps } from "@webiny/api-core/testing/environment.js";
import type { ApiCoreStorageOperationsBuilder } from "@webiny/api-core/types/core.js";
import { processLegacyPlugins } from "./bridgeLegacyPlugins.js";
import { Extension } from "~/api/Extension.js";
import { TestIdentity } from "@webiny/api-core-testing";
import { TestAuthenticator } from "@webiny/api-core-testing";
import { TestPermissions } from "@webiny/api-core-testing";
import { TestAuthorizer } from "@webiny/api-core-testing";
import { AuthTriggerHandler } from "@webiny/api-core-testing";
import { RootTenantInitializer } from "@webiny/api-core-testing";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import type { Container } from "@webiny/di";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { BuildTaskStatus } from "~/api/features/BuildTaskStatus/abstractions.js";
import { NoopTaskService } from "~/testing/index.js";
import { FakeBuildTaskStatus } from "~/testing/index.js";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NullLogger } from "@webiny/api-core/features/logger/index.js";

export interface UseHandlerParams {
    permissions?: SecurityPermission[];
    identity?: IdentityData;
    register?: (container: Container) => void;
}

const defaultIdentity: IdentityData = {
    id: "id-12345678",
    type: "admin",
    displayName: "John Doe"
};

const defaultPermissions: SecurityPermission[] = [
    { name: "navigationMenus.menu", rwd: "rwd", pw: "pu" },
    { name: "*" }
];

export interface UseHandlerContext {
    container: Container;
}

export const useHandler = (params?: UseHandlerParams) => {
    const apiCoreStorage = getStorageOps<ApiCoreStorageOperationsBuilder>("apiCore");
    const cmsStorage = getStorageOps("cms");

    const resolvedIdentity = params?.identity ?? defaultIdentity;
    const resolvedPermissions = params?.permissions ?? defaultPermissions;

    let capturedCtx: UseHandlerContext | null = null;

    const handler = createTestHttpHandler({
        root: container => {
            container.registerInstance(TestIdentity, resolvedIdentity);
            container.registerInstance(TestPermissions, { list: resolvedPermissions });
            container.register(TestAuthenticator);
            container.register(TestAuthorizer);
            container.registerDecorator(AuthTriggerHandler);
            container.registerDecorator(RootTenantInitializer);
        },
        child: async container => {
            const wcpLicense = await WcpLicenseLoader.load(createTestWcpLicense());
            registerApiCoreStorageOperations(container, apiCoreStorage.storageOperations);
            const logger = new NullLogger();
            container.registerInstance(Logger, logger);
            ApiCoreFeature.register(container, { wcpLicense });
            processLegacyPlugins(container, cmsStorage.plugins);
            HeadlessCmsFeature.register(container, { type: "manage" });

            container.registerInstance(TaskService, new NoopTaskService());
            container.registerInstance(BuildTaskStatus, new FakeBuildTaskStatus());

            params?.register?.(container);
            Extension.register(container);

            capturedCtx = { container };

            GraphQLEngineFeature.register(container);
        }
    });

    return {
        handle: async (): Promise<UseHandlerContext> => {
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
            if (!capturedCtx) {
                throw new Error("The test handler did not build a container.");
            }
            return capturedCtx;
        }
    };
};
