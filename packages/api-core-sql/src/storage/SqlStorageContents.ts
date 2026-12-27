import type { Knex } from "knex";
// Deep imports: the package root pulls in all of api-core.
import { RootTenantId } from "@webiny/api-core/features/tenancy/TenantStorages/RootTenantId.js";
import { TenantStorageId } from "@webiny/api-core/features/tenancy/TenantStorages/TenantStorageId.js";
import { createStorageOperations as createTenancyStorageOperations } from "~/tenancy/index.js";
import { RolesTable } from "~/security/RolesTable.js";
import { TableManager } from "~/TableManager.js";
import type { SqlStorage } from "./types.js";

/**
 * What a storage's own database holds, read past the tenant scopes, which reach root's data on the
 * default storage only. Its schema must be set up already (`runSqlSchemaSetups`).
 */
export class SqlStorageContents {
    private constructor(
        private readonly knex: Knex,
        private readonly tableManager: TableManager
    ) {}

    static of({ knex, tableNamePrefix }: SqlStorage): SqlStorageContents {
        const tableManager = new TableManager(knex, tableNamePrefix, { schemaManaged: true });
        return new SqlStorageContents(knex, tableManager);
    }

    /**
     * The storage the root tenant's record in this database is on, or `null` when the database holds
     * no root.
     */
    async getRootStorage(): Promise<TenantStorageId | null> {
        const tenants = createTenancyStorageOperations({
            knex: this.knex,
            tableManager: this.tableManager
        });
        const [root] = await tenants.getTenantsByIds([RootTenantId.VALUE]);
        return root ? TenantStorageId.fromStored(root.settings?.storage) : null;
    }

    /** Whether tenants other than root were installed in this database. */
    async hasOtherTenants(): Promise<boolean> {
        const role = await this.knex(this.tableManager.resolve(RolesTable.NAME))
            .whereNot("tenant", RootTenantId.VALUE)
            .first("tenant");
        return Boolean(role);
    }
}
