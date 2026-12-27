import { createAbstraction } from "@webiny/feature/api";
import type { AdminUsersTable } from "~/adminUsers/AdminUsersTable.js";
import type { KeyValueCollectionsTable } from "~/keyValueStore/KeyValueCollectionsTable.js";
import type { KeyValuesTable } from "~/keyValueStore/KeyValuesTable.js";
import type { ApiKeysTable } from "~/security/ApiKeysTable.js";
import type { RolesTable } from "~/security/RolesTable.js";
import type { TeamsTable } from "~/security/TeamsTable.js";

export interface ICoreTables {
    readonly roles: RolesTable;
    readonly teams: TeamsTable;
    readonly apiKeys: ApiKeysTable;
    readonly users: AdminUsersTable;
    readonly keyValues: KeyValuesTable;
    readonly keyValueCollections: KeyValueCollectionsTable;
}

/* The core tables with a tenant's own data, on the container's connection and table settings. */
export const CoreTables = createAbstraction<ICoreTables>("ApiCoreSql/CoreTables");

export namespace CoreTables {
    export type Interface = ICoreTables;
}
