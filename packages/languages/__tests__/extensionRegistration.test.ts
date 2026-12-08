/**
 * Real-app integration guard for the Languages api extension registration path: the generated
 * extensions.ts wraps it in createRegisterExtensionPlugin(ctx => registerExtension(ctx.container,
 * Extension)) dispatched via registerExtensions (how the real app handler applies generated
 * extensions, at register time), NOT a direct Extension.register(container). If the wbyLanguage
 * model resolves, the indirection works.
 */
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createTestHttpHandler } from "@webiny/api-kernel-core/features/testing";
import { ApiCoreFeature } from "@webiny/api-core";
import { registerApiCoreStorageOperations } from "@webiny/api-core";
import { GraphQLEngineFeature } from "@webiny/api-graphql";
import { createRegisterExtensionPlugin } from "@webiny/handler/plugins/RegisterExtensionPlugin.js";
import { registerExtensions } from "@webiny/handler";
import { registerExtension } from "@webiny/project/utils/registerExtension.js";
import { HeadlessCmsFeature } from "@webiny/api-headless-cms";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/abstractions.js";
import { getStorageOps } from "@webiny/api-core/testing/environment.js";
import { createTestWcpLicense } from "@webiny/wcp/testing/createTestWcpLicense.js";
import { WcpLicenseLoader } from "@webiny/api-core/features/wcp/WcpLicenseLoader.js";
import type { ApiCoreStorageOperationsBuilder } from "@webiny/api-core/types/core.js";
import { Extension } from "~/api/Extension.js";
import { LANGUAGE_MODEL_ID } from "~/shared/constants.js";
import { TestIdentity } from "@webiny/api-core-testing";
import { TestAuthenticator } from "@webiny/api-core-testing";
import { TestPermissions } from "@webiny/api-core-testing";
import { TestAuthorizer } from "@webiny/api-core-testing";
import { AuthTriggerHandler } from "@webiny/api-core-testing";
import { RootTenantInitializer } from "@webiny/api-core-testing";
import { processLegacyPlugins } from "./utils/bridgeLegacyPlugins";
import type { IdentityData } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import type { ILicense } from "@webiny/wcp/types.js";
import { NullLicense } from "@webiny/wcp";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NullLogger } from "@webiny/api-core/features/logger/index.js";

const defaultIdentity: IdentityData = { id: "12345678", type: "admin", displayName: "John Doe" };
const defaultPermissions: SecurityPermission[] = [{ name: "*" }];

const getLanguageModel = async (wcpLicense: ILicense) => {
    const apiCoreStorage = getStorageOps<ApiCoreStorageOperationsBuilder>("apiCore");
    const cmsStorage = getStorageOps("cms");

    const capturedCtx: { value?: Record<string, any> } = {};

    const handler = createTestHttpHandler({
        root: container => {
            container.registerInstance(TestIdentity, defaultIdentity);
            container.registerInstance(TestPermissions, { list: defaultPermissions });
            container.register(TestAuthenticator);
            container.register(TestAuthorizer);
            container.registerDecorator(AuthTriggerHandler);
            container.registerDecorator(RootTenantInitializer);
        },
        child: async container => {
            registerApiCoreStorageOperations(container, apiCoreStorage.storageOperations);
            const logger = new NullLogger();
            container.registerInstance(Logger, logger);
            ApiCoreFeature.register(container, { wcpLicense });

            processLegacyPlugins(container, cmsStorage.plugins);

            HeadlessCmsFeature.register(container, { type: "manage" });

            // The app path: NOT Extension.register(container) directly. registerExtensions is
            // how the real app handler dispatches generated extensions (register-time).
            await registerExtensions(container, [
                createRegisterExtensionPlugin(ctx => {
                    registerExtension(ctx.container, Extension);
                })
            ]);

            capturedCtx.value = { container };

            GraphQLEngineFeature.register(container);
        }
    });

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

    const ctx = capturedCtx.value!;
    const getModel = ctx.container.resolve(GetModelUseCase);
    return getModel.execute(LANGUAGE_MODEL_ID);
};

describe("Languages api extension — registered via the app indirection", () => {
    it("registers the wbyLanguage model through registerExtension", async () => {
        const wcpLicense = await WcpLicenseLoader.load(createTestWcpLicense());

        const result = await getLanguageModel(wcpLicense);

        expect(result.isOk()).toBe(true);
    });

    // The extension gates itself on the `languages` flag, which a project without a WCP license
    // does not have.
    it("registers nothing without a license", async () => {
        const result = await getLanguageModel(new NullLicense());

        expect(result.isFail()).toBe(true);
    });
});
