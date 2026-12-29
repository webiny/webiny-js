import { CoreTables } from "./abstractions.js";
import { CopiedRecordsTable } from "./CopiedRecordsTable.js";
import { TenantCopiesTable } from "./TenantCopiesTable.js";
import { AdminUsersTable } from "~/adminUsers/AdminUsersTable.js";
import { KnexClient } from "~/feature/KnexClient/index.js";
import { KeyValueCollectionsTable } from "~/keyValueStore/KeyValueCollectionsTable.js";
import { KeyValuesTable } from "~/keyValueStore/KeyValuesTable.js";
import { SqlSchemaConfig } from "~/schemaConfig/index.js";
import { ApiKeysTable } from "~/security/ApiKeysTable.js";
import { RolesTable } from "~/security/RolesTable.js";
import { TeamsTable } from "~/security/TeamsTable.js";
import { TableManager } from "~/TableManager.js";

class SqlCoreTablesImpl implements CoreTables.Interface {
    public readonly roles: RolesTable;
    public readonly teams: TeamsTable;
    public readonly apiKeys: ApiKeysTable;
    public readonly users: AdminUsersTable;
    public readonly keyValues: KeyValuesTable;
    public readonly keyValueCollections: KeyValueCollectionsTable;
    public readonly tenantCopies: TenantCopiesTable;
    public readonly copiedRecords: CopiedRecordsTable;

    public constructor({ client }: KnexClient.Interface, schemaConfig?: SqlSchemaConfig.Interface) {
        const tableManager = new TableManager(client, schemaConfig?.tableNamePrefix, {
            schemaManaged: schemaConfig?.isManaged() === true
        });
        this.roles = new RolesTable(client, tableManager);
        this.teams = new TeamsTable(client, tableManager);
        this.apiKeys = new ApiKeysTable(client, tableManager);
        this.users = new AdminUsersTable(client, tableManager);
        this.keyValues = new KeyValuesTable(client, tableManager);
        this.keyValueCollections = new KeyValueCollectionsTable(client, tableManager);
        this.tenantCopies = new TenantCopiesTable(client, tableManager);
        this.copiedRecords = new CopiedRecordsTable(client, tableManager);
    }
}

export const SqlCoreTables = CoreTables.createImplementation({
    implementation: SqlCoreTablesImpl,
    dependencies: [KnexClient, [SqlSchemaConfig, { optional: true }]]
});
