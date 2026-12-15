import { TenantStorageAuroraPostgres } from "@webiny/project-extensions-aws/extensions/TenantStorageAuroraPostgres.js";
import {
    POSTGRES_DEFAULT_MAX_CAPACITY,
    POSTGRES_DEFAULT_MIN_CAPACITY,
    POSTGRES_DEFAULT_READERS
} from "@webiny/project-extensions-aws/extensions/AuroraPostgresCluster.js";
import type { TenantStorageDeclaration } from "@webiny/project/tenantStorages/index.js";
import { type IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import { DefaultStorage } from "./DefaultStorage.js";

/** How the component is named in errors and in the storages line. */
export const TENANT_STORAGE_AURORA_POSTGRES = "<Infra.TenantStorage.AuroraPostgres>";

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
            family: DefaultStorage.AURORA_POSTGRES,
            component: TENANT_STORAGE_AURORA_POSTGRES,
            minCapacity: params.minCapacity ?? POSTGRES_DEFAULT_MIN_CAPACITY,
            maxCapacity: params.maxCapacity ?? POSTGRES_DEFAULT_MAX_CAPACITY,
            readers: params.readers ?? POSTGRES_DEFAULT_READERS,
            rdsProxy: params.rdsProxy === true
        };
    });
};
