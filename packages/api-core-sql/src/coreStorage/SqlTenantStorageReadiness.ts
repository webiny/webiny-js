// A deep import: the package root pulls in all of api-core.
import { TenantStorageReadiness } from "@webiny/api-core/features/tenancy/TenantStorageReadiness/index.js";
import { KnexClient } from "~/feature/KnexClient/index.js";
import { SqlSchemaConfig } from "~/schemaConfig/index.js";

/** A table every installation writes to (the security installer's roles). */
const ROLES_TABLE = "webiny_core_roles";

/**
 * A SQL storage can take a new tenant when its database answers and, when its schema is managed (set
 * up before the API took traffic, so nothing creates tables at runtime), the schema setup ran on it.
 * An unmanaged schema creates its tables on first use, so there's nothing more to check.
 */
class SqlTenantStorageReadinessImpl implements TenantStorageReadiness.Interface {
    constructor(
        private knexClient: KnexClient.Interface,
        private schemaConfig: SqlSchemaConfig.Interface | undefined
    ) {}

    async check(): Promise<void> {
        const knex = this.knexClient.client;
        try {
            await knex.raw("SELECT 1");
        } catch (error) {
            const reason = error instanceof Error ? error.message : String(error);
            throw new Error(`the database is not reachable (${reason}).`);
        }

        if (!this.schemaConfig?.isManaged()) {
            return;
        }
        const prefix = this.schemaConfig.tableNamePrefix;
        const table = prefix ? `${prefix}_${ROLES_TABLE}` : ROLES_TABLE;
        if (!(await knex.schema.hasTable(table))) {
            throw new Error(`its schema is not set up (table "${table}" is missing).`);
        }
    }
}

export const SqlTenantStorageReadiness = TenantStorageReadiness.createImplementation({
    implementation: SqlTenantStorageReadinessImpl,
    dependencies: [KnexClient, [SqlSchemaConfig, { optional: true }]]
});
