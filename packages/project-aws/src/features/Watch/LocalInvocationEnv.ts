import type { WatchLocalFilesService } from "~/abstractions/services/WatchLocalFilesService.js";
import { TENANT_STORAGES_ENV } from "~/pulumi/apps/api/tenantStoragesEnv.js";
import { TENANT_STORAGES_SECRET_ARN_ENV } from "~/pulumi/apps/api/tenantStoragesEnv.js";
import { TENANT_STORAGES_SECRET_VERSION_ENV } from "~/pulumi/apps/api/tenantStoragesEnv.js";
import type { TenantStoragesSecretReader } from "./TenantStoragesSecretReader.js";

export class LocalInvocationEnv {
    constructor(
        private readonly watchLocalFilesService: WatchLocalFilesService.Interface,
        private readonly tenantStoragesSecretReader: TenantStoragesSecretReader
    ) {}

    // The storages' list goes in before the paths are replaced: its entries hold such paths too.
    async fromDeployed(deployedEnv: Record<string, string>): Promise<Record<string, string>> {
        const env = { ...deployedEnv };
        const secretArn = env[TENANT_STORAGES_SECRET_ARN_ENV];
        if (secretArn && !env[TENANT_STORAGES_ENV]) {
            env[TENANT_STORAGES_ENV] = await this.tenantStoragesSecretReader.read(
                secretArn,
                env[TENANT_STORAGES_SECRET_VERSION_ENV]
            );
        }
        return this.watchLocalFilesService.toLocalEnv(env);
    }
}
