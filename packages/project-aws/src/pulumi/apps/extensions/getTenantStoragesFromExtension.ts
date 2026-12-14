import { TenantStorageAuroraPostgres } from "@webiny/project-extensions-aws/extensions/TenantStorageAuroraPostgres.js";
import {
    POSTGRES_DEFAULT_MAX_CAPACITY,
    POSTGRES_DEFAULT_MIN_CAPACITY,
    POSTGRES_DEFAULT_READERS
} from "@webiny/project-extensions-aws/extensions/AuroraPostgresCluster.js";
import { ExternalPostgres } from "@webiny/project-extensions-aws/extensions/ExternalPostgres.js";
import { DatabaseSetup } from "@webiny/project/extensions/index.js";
import type { TenantStorageDeclaration } from "@webiny/project/tenantStorages/index.js";
import { type IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";

/** How the component is named in errors and in the storages line. */
export const TENANT_STORAGE_AURORA_POSTGRES = "<Infra.TenantStorage.AuroraPostgres>";

const AURORA_POSTGRES = "Aurora Postgres";

/** One `<Infra.TenantStorage.AuroraPostgres>`, with its cluster's defaults filled in. */
export interface AuroraPostgresTenantStorage extends TenantStorageDeclaration {
    minCapacity: number;
    maxCapacity: number;
    readers: number;
    rdsProxy: boolean;
}

/** Every `<Infra.TenantStorage.AuroraPostgres>` in the config, in the order it declares them. */
export const getTenantStoragesFromExtension = (
    projectConfig: IProjectConfigModel
): AuroraPostgresTenantStorage[] => {
    return projectConfig.extensionsByType(TenantStorageAuroraPostgres).map(extension => {
        const params = extension.params;
        return {
            id: params.id,
            label: params.label,
            retired: params.retired === true,
            family: AURORA_POSTGRES,
            component: TENANT_STORAGE_AURORA_POSTGRES,
            minCapacity: params.minCapacity ?? POSTGRES_DEFAULT_MIN_CAPACITY,
            maxCapacity: params.maxCapacity ?? POSTGRES_DEFAULT_MAX_CAPACITY,
            readers: params.readers ?? POSTGRES_DEFAULT_READERS,
            rdsProxy: params.rdsProxy === true
        };
    });
};

const DEFAULT_FAMILIES: Record<string, string> = {
    ddb: "DynamoDB",
    "ddb+os": "DynamoDB + OpenSearch",
    pg: AURORA_POSTGRES
};

/**
 * The family of the deploy's default storage, as a person reads it: the database setup the config
 * picks (`DatabaseSetup`: `ddb`, `ddb+os` with `<Infra.OpenSearch enabled />`, `pg` with
 * `<Infra.AuroraPostgres />`), or the name an external Postgres database gives itself
 * (`ExternalPostgres`, which also sets `pg`).
 */
export const getDefaultStorageFamily = (projectConfig: IProjectConfigModel): string => {
    const [externalPostgres] = projectConfig.extensionsByType(ExternalPostgres);
    if (externalPostgres) {
        return externalPostgres.params.storageFamily;
    }
    const [databaseSetup] = projectConfig.extensionsByType(DatabaseSetup);
    const setupName = databaseSetup?.params.setupName ?? "ddb";
    return DEFAULT_FAMILIES[setupName] ?? setupName;
};
