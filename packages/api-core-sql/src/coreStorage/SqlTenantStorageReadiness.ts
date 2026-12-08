// A deep import: the package root pulls in all of api-core.
import { TenantStorageNotReadyError } from "@webiny/api-core/features/tenancy/TenantStorageReadiness/index.js";
import { TenantStorageReadiness } from "@webiny/api-core/features/tenancy/TenantStorageReadiness/index.js";
import { Result } from "@webiny/feature/api";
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

    async check(): Promise<Result<void, TenantStorageNotReadyError>> {
        const knex = this.knexClient.client;
        try {
            await knex.raw("SELECT 1");
        } catch (error) {
            return Result.fail(
                TenantStorageNotReadyError.unreachable(
                    `the database is not reachable (${messageOf(error)}).`
                )
            );
        }

        if (!this.schemaConfig?.isManaged()) {
            return Result.ok();
        }
        const prefix = this.schemaConfig.tableNamePrefix;
        const table = prefix ? `${prefix}_${ROLES_TABLE}` : ROLES_TABLE;
        let hasTable: boolean;
        try {
            hasTable = await knex.schema.hasTable(table);
        } catch (error) {
            return Result.fail(
                TenantStorageNotReadyError.unreachable(
                    `the database is not reachable (${messageOf(error)}).`
                )
            );
        }
        if (!hasTable) {
            return Result.fail(
                TenantStorageNotReadyError.notSetUp(
                    `its schema is not set up (table "${table}" is missing).`
                )
            );
        }
        return Result.ok();
    }
}

function messageOf(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

export const SqlTenantStorageReadiness = TenantStorageReadiness.createImplementation({
    implementation: SqlTenantStorageReadinessImpl,
    dependencies: [KnexClient, [SqlSchemaConfig, { optional: true }]]
});
