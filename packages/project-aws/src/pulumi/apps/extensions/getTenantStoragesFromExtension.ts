import { TenantStorageAuroraPostgres } from "@webiny/project-extensions-aws/extensions/TenantStorageAuroraPostgres.js";
import { ExternalTenantStorage } from "@webiny/project-extensions-aws/extensions/ExternalTenantStorage.js";
import { type IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import { type AuroraPostgresTenantStorage, TenantStorage } from "./TenantStorage.js";

export {
    TENANT_STORAGE_AURORA_POSTGRES,
    TenantStorage,
    type AuroraClusterSettings,
    type AuroraPostgresTenantStorage
} from "./TenantStorage.js";

/**
 * Every `<Infra.Core.TenantStorage.AuroraPostgres>` in the config, in the order it declares them.
 */
export const getTenantStoragesFromExtension = (
    projectConfig: IProjectConfigModel
): AuroraPostgresTenantStorage[] => {
    return projectConfig
        .extensionsByType(TenantStorageAuroraPostgres)
        .map(extension => TenantStorage.fromAurora(extension.params));
};

/** Every external storage in the config (`ExternalTenantStorage`), in the order it declares them. */
export const getExternalTenantStoragesFromExtension = (
    projectConfig: IProjectConfigModel
): TenantStorage[] => {
    return projectConfig
        .extensionsByType(ExternalTenantStorage)
        .map(extension => TenantStorage.fromExternal(extension.params));
};

/**
 * Every extra storage the config declares: each `<Infra.Core.TenantStorage.AuroraPostgres>`, then
 * each external one. What the id checks, the storages line, the removal guard and the API's build
 * count.
 */
export const getDeclaredTenantStorages = (projectConfig: IProjectConfigModel): TenantStorage[] => {
    return [
        ...getTenantStoragesFromExtension(projectConfig),
        ...getExternalTenantStoragesFromExtension(projectConfig)
    ];
};
