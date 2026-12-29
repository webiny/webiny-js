import { createRegisterExtensionPlugin } from "@webiny/handler";
import type { Knex } from "knex";
import { KnexClientFeature } from "./feature/KnexClient/index.js";
import { SqlDialect } from "./feature/SqlDialect/index.js";

export { createApiCoreSql } from "./createApiCoreSql.js";
export { ApiCoreSqlFeature } from "./coreStorage/index.js";
export { PgCoreTenantCopyFeature } from "./tenantCopy/feature.js";
export { CopiedRecords } from "./tenantCopy/abstractions.js";
export { CoreTables } from "./tenantCopy/abstractions.js";
export { SqlConnectionFeature, setSqlServiceManifestLoader } from "./connection/index.js";
export type { SqlConnectionConfig } from "./connection/index.js";
export { getSqlTablePrefix } from "./getSqlTablePrefix.js";
export { TableManager } from "./TableManager.js";
export type { TableManagerOptions } from "./TableManager.js";
export { SqlSchemaConfig } from "./schemaConfig/index.js";
export {
    SqlSchemaSetup,
    SqlSchemaSetupRunner,
    runSchemaSetupSteps,
    runSqlSchemaSetups
} from "./schemaSetup/index.js";
export type {
    ISqlSchemaSetupRequest,
    ISqlSchemaSetupRequestOptions,
    RunSqlSchemaSetupsParams,
    SqlSchemaSetupResult,
    RequiredSqlSchemaSetup,
    RunSchemaSetupStepsParams,
    SqlSchemaSetupRunParams
} from "./schemaSetup/index.js";
export { getSchemaMemory } from "./schemaMemory/getSchemaMemory.js";
export { DatabaseConnection } from "./schemaMemory/DatabaseConnection.js";
export { ensureTable, createTableIfMissing, recordTable } from "./schemaMemory/ensureTable.js";
export type { EnsureTableParams, TableCreator, TableUpgrade } from "./schemaMemory/ensureTable.js";
export type { ISchemaMemory } from "./schemaMemory/getSchemaMemory.js";
export type { SqlStorage } from "./storage/types.js";
export {
    createSqlRequestStorage,
    createSqlTenantStorageBackend,
    registerTenantStorageBackend
} from "./storage/sqlTenantStorage.js";
export type {
    CreateSqlTenantStorageBackendParams,
    RegisterSqlStorageParts
} from "./storage/sqlTenantStorage.js";
export { SqlStorages } from "./storage/SqlStorages.js";
export type { SqlStoragesParams } from "./storage/SqlStorages.js";
export { SqlStorageContents } from "./storage/SqlStorageContents.js";
export { DefaultStorageCheck, DefaultStorageChangedError } from "./defaultStorage/index.js";
export { SqlStorageIdentity } from "./storage/SqlStorageIdentity.js";
export type { SqlStorageIdentityParams } from "./storage/SqlStorageIdentity.js";
export { isPostgresScope, isSqlScope } from "./scopeStorage/index.js";
export * from "./connectionErrors/index.js";
export { SqlServiceManifestLoader, SqlServiceManifestWriter } from "./serviceDiscovery/index.js";

export { KnexClient } from "./feature/KnexClient/index.js";
export { SqlDialect };
export type { ISqlDialect, SqlDialectName } from "./feature/SqlDialect/index.js";

interface IRegisterApiCoreSqlExtension {
    knex: Knex;
    /** The connection's database family, registered as `SqlDialect` (`isPostgresScope` reads it). */
    dialect: SqlDialect.Name;
}

export const registerSQLCore = ({ knex, dialect }: IRegisterApiCoreSqlExtension) => {
    return createRegisterExtensionPlugin(async context => {
        KnexClientFeature.register(context.container, knex);
        context.container.registerInstance(SqlDialect, { name: dialect });
    });
};
