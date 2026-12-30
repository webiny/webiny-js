import { TenantStorageEnv } from "@webiny/api-storage-pg";
import { TENANT_STORAGES_ENV } from "@webiny/api-storage-pg";
import type { TenantStorageEnvEntry } from "@webiny/api-storage-pg";
import { readSecretString } from "~/connection/readSecretString.js";

type Env = Record<string, string | undefined>;

/*
 * An inline `WEBINY_TENANT_STORAGES` wins (local runs, tests). A deployed function has the ARN and
 * the version of the secret its deploy wrote the list to: by version, so it reads the list it was
 * deployed with.
 */
export const readTenantStorages = async (env: Env): Promise<TenantStorageEnvEntry[]> => {
    const secretArn = env.WEBINY_TENANT_STORAGES_SECRET_ARN;
    if (env[TENANT_STORAGES_ENV] || !secretArn) {
        return TenantStorageEnv.parse(env[TENANT_STORAGES_ENV]).entries;
    }

    const versionId = env.WEBINY_TENANT_STORAGES_SECRET_VERSION;
    const list = await readSecretString({ secretArn, versionId });
    if (!list) {
        throw new Error(`The tenant storages' secret ${secretArn} is empty.`);
    }
    return TenantStorageEnv.parse(list).entries;
};
