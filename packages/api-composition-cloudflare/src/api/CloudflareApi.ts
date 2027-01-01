import { ApiRequestRegistration } from "@webiny/api-composition-core";
import { guardDeclaredTenantStorages } from "@webiny/api-composition-core";
import { registerApiRequestStack } from "@webiny/api-composition-core";
import type { RegisterApiRequestStackConfig } from "@webiny/api-composition-core";
import type { Logger } from "@webiny/api-core/features/logger/index.js";
import { runSqlSchemaSetups } from "@webiny/api-core-sql";
import type { SqlSchemaSetupResult } from "@webiny/api-core-sql";
import { Kernel } from "@webiny/api-kernel-core";
import type { IHttpResponse } from "@webiny/api-kernel-core";
import { EnvCloudflareConfig } from "~/config/EnvCloudflareConfig.js";
import { ApiStorages } from "~/storage/ApiStorages.js";
import { WorkerHttpInput } from "~/transport/index.js";
import { createApiStackConfig } from "./createApiStackConfig.js";
import { registerApiRoot } from "./registerApiRoot.js";
import type { CloudflareApiConfig } from "./types.js";

export interface CloudflareApiOptions {
    logger: Logger.Interface;
    // The setup Worker sets the schema up, so the API never checks for or creates tables.
    schemaManaged: boolean;
}

/*
 * One whole API: a root container and the connection pools it runs on. Creating it does nothing yet.
 * The root is built by the first request.
 */
export class CloudflareApi {
    private constructor(
        private readonly kernel: Kernel,
        private readonly stackConfig: RegisterApiRequestStackConfig,
        readonly storages: ApiStorages
    ) {}

    static create(config: CloudflareApiConfig, options: CloudflareApiOptions): CloudflareApi {
        const { logger, schemaManaged } = options;
        const env = EnvCloudflareConfig.fromEnv(process.env);
        const stackConfig = createApiStackConfig(config, env);
        const storages = ApiStorages.create(config, schemaManaged);

        const kernel = Kernel.init({
            root: root => {
                return registerApiRoot({
                    root,
                    stackConfig,
                    hosting: env.hosting,
                    logger,
                    storages
                });
            },
            child: container => registerApiRequestStack(container, stackConfig)
        });
        return new CloudflareApi(kernel, stackConfig, storages);
    }

    handle(request: Request): Promise<IHttpResponse> {
        const input = WorkerHttpInput.from(request);
        return this.kernel.handle(input);
    }

    // What a standalone server does before it takes traffic.
    async setUpDatabase(): Promise<SqlSchemaSetupResult[]> {
        const root = await this.kernel.getRootContainer();
        const setups = await runSqlSchemaSetups({
            root,
            request: root.resolve(ApiRequestRegistration)
        });
        await this.storages.assertDefaultUnchanged();
        await guardDeclaredTenantStorages({
            root,
            registerRequest: container => registerApiRequestStack(container, this.stackConfig)
        });
        return setups;
    }
}
