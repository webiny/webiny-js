import type { Container } from "@webiny/di";
import { ApiRequestRegistration } from "@webiny/api-composition-core";
import { assertNoBakedSecrets } from "@webiny/api-composition-core";
import { HostingConfig } from "@webiny/api-composition-core";
import { registerApiRequestStackInOneContainer } from "@webiny/api-composition-core";
import { registerHttpTransport } from "@webiny/api-composition-core";
import { registerRootAllowedRequestHeaders } from "@webiny/api-composition-core";
import { registerRootBuildParams } from "@webiny/api-composition-core";
import type { RegisterApiRequestStackConfig } from "@webiny/api-composition-core";
import { EncryptionKeyCacheFeature } from "@webiny/api-core/features/encryption/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { TenantScopesRootFeature } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { JwksStoreFeature } from "@webiny/api-core/idp/index.js";
import { GraphQLSchemaCacheFeature } from "@webiny/api-graphql";
import { RandomProcessOwner } from "@webiny/api-kernel-core";
import { UnavailableTaskService } from "~/placeholders/index.js";
import type { ApiStorages } from "~/storage/ApiStorages.js";
import { WorkerHttpFeature } from "~/transport/index.js";
import { WorkerHttpInputHandler } from "~/transport/index.js";
import { registerSchemaCacheLimit } from "./registerSchemaCacheLimit.js";

export interface RegisterApiRootParams {
    root: Container;
    stackConfig: RegisterApiRequestStackConfig;
    hosting: HostingConfig.Interface;
    logger: Logger.Interface;
    storages: ApiStorages;
}

// It runs on an object's first request, so nothing here may query the database.
export async function registerApiRoot(params: RegisterApiRootParams): Promise<void> {
    const { root, stackConfig, hosting, logger, storages } = params;

    const extensions = stackConfig.extensions();
    const buildParams = await registerRootBuildParams(root, extensions);
    assertNoBakedSecrets(buildParams);
    registerSchemaCacheLimit(root);

    root.registerInstance(HostingConfig, hosting);
    root.registerInstance(Logger, logger);
    root.register(RandomProcessOwner).inSingletonScope();

    registerHttpTransport(root, WorkerHttpFeature, WorkerHttpInputHandler);
    TenantScopesRootFeature.register(root);
    root.registerInstance(ApiRequestRegistration, {
        register: (container, options) => {
            return registerApiRequestStackInOneContainer(container, stackConfig, options);
        }
    });

    await storages.register(root);

    GraphQLSchemaCacheFeature.register(root);
    EncryptionKeyCacheFeature.register(root);
    JwksStoreFeature.register(root);
    root.register(UnavailableTaskService);

    // Last: it builds what a request has, the project's extensions included.
    await registerRootAllowedRequestHeaders(root);
}
