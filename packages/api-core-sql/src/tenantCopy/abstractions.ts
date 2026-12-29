import type { Knex } from "knex";
import { createAbstraction } from "@webiny/feature/api";
import type { CopiedRecord } from "@webiny/api-core/domain/tenancy/CopiedRecord.js";
import type { TenantDataKind } from "@webiny/api-core/domain/tenancy/TenantDataKind.js";
import type { CopiedRecordsTable } from "./CopiedRecordsTable.js";
import type { TenantCopiesTable } from "./TenantCopiesTable.js";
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
    /* Only on Postgres. */
    readonly tenantCopies: TenantCopiesTable;
    readonly copiedRecords: CopiedRecordsTable;
}

/* The core tables with a tenant's own data, on the container's connection and table settings. */
export const CoreTables = createAbstraction<ICoreTables>("ApiCoreSql/CoreTables");

export namespace CoreTables {
    export type Interface = ICoreTables;
}

interface IListCopiedParams {
    /* The last key of the page before, or `null` for the first page. */
    after: string | null;
    limit: number;
}

interface IListInRoundParams extends IListCopiedParams {
    round: number;
}

export interface ICopiedRecords {
    ensureTables(): Promise<void>;
    /* Fails unless this move may still write. Another one can't start before the transaction ends. */
    assertCopy(trx: Knex.Transaction, copyId: string): Promise<void>;
    find(kind: TenantDataKind, keys: string[]): Promise<Map<string, CopiedRecord>>;
    save(trx: Knex.Transaction, kind: TenantDataKind, records: CopiedRecord[]): Promise<void>;
    markSeen(
        trx: Knex.Transaction,
        kind: TenantDataKind,
        keys: string[],
        round: number
    ): Promise<void>;
    /* The records that the move wrote, in the order of their keys. */
    listWritten(kind: TenantDataKind, params: IListCopiedParams): Promise<CopiedRecord[]>;
    countWritten(kind: TenantDataKind): Promise<number>;
    /* The keys of what the old storage had, and that the round hasn't come across. */
    listUnseen(kind: TenantDataKind, params: IListInRoundParams): Promise<string[]>;
    /* What the round added, changed or deleted, in the order of the keys. */
    listCarriedOver(kind: TenantDataKind, params: IListInRoundParams): Promise<CopiedRecord[]>;
}

/* What a move noted about each record of the scope's tenant that it wrote. For the storages' writers. */
export const CopiedRecords = createAbstraction<ICopiedRecords>("ApiCoreSql/CopiedRecords");

export namespace CopiedRecords {
    export type Interface = ICopiedRecords;
    export type ListParams = IListCopiedParams;
    export type ListInRoundParams = IListInRoundParams;
}
