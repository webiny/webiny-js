import { createFeature } from "@webiny/feature/api";
import { SqlCoreTables } from "~/tenantCopy/CoreTables.js";
import { SqlApiCoreStorageOperationsFactory } from "./SqlApiCoreStorageOperationsFactory.js";
import { CoreSqlSchemaSetup } from "./CoreSqlSchemaSetup.js";
import { SqlTenancyStorageOperationsFactory } from "./SqlTenancyStorageOperationsFactory.js";
import { SqlTenantStorageReadiness } from "./SqlTenantStorageReadiness.js";

/**
 * The SQL core storage of a tenant scope: the implementation of `ApiCoreStorageOperationsFactory`,
 * which `ApiCoreFeature.register` resolves and builds, the tenant registry's
 * (`TenancyStorageOperationsFactory`, used in root's scope and the default storage's), and the `core`
 * schema setup step. Mirrors `ApiCoreDdbFeature`.
 *
 * Registered per request (by the SQL storage's `RequestStorage`). It runs on what the root holds:
 * the connection (`KnexClient`) and the table prefix and schema-managed setting (`SqlSchemaConfig`),
 * both registered by `SqlConnectionFeature`.
 */
export const ApiCoreSqlFeature = createFeature({
    name: "ApiCoreSql",
    register(container) {
        container.register(SqlCoreTables);
        container.register(SqlApiCoreStorageOperationsFactory);
        container.register(SqlTenancyStorageOperationsFactory);
        container.register(CoreSqlSchemaSetup);
        container.register(SqlTenantStorageReadiness);
    }
});
