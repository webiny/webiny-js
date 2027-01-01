import type { Knex } from "knex";
import { createAbstraction } from "@webiny/feature/api";
import type { CredentialsTable } from "~/credentials/CredentialsTable.js";

interface IListPageParams {
    /* The last user of the page before, or `null` for the first page. */
    after: string | null;
    /* Users per page. Some can have no login. */
    limit: number;
}

interface ITenantLoginsPage {
    rows: CredentialsTable.Row[];
    /* `null` after the last page. */
    next: string | null;
}

export interface ITenantLogins {
    ensureTables(): Promise<void>;
    /* The logins of the scope's tenant's users, in the order of the users' ids. */
    listPage(params: IListPageParams): Promise<ITenantLoginsPage>;
    /*
     * Only the logins that no other tenant in the database has a user for. Safe to delete. It reads all
     * of the tenant's users: `pickOwnIds` is for a few logins.
     */
    queryOwn(): Knex.QueryBuilder<CredentialsTable.Row>;
    /*
     * Which of these logins of other users a tenant left here when it moved away: root's map gives the
     * email to the scope's tenant, and the user is in no tenant that runs on this storage. Nobody signs
     * in with them. Returns their users' ids.
     */
    pickLeftoverIds(logins: CredentialsTable.Row[]): Promise<string[]>;
    /* The logins of these users, without the users that the scope's tenant doesn't have. */
    listByUserIds(userIds: string[]): Promise<CredentialsTable.Row[]>;
    /* Which of these users another tenant in the database has. */
    pickSharedIds(userIds: string[], db?: Knex): Promise<string[]>;
    /* Which of these users only the scope's tenant has, of all tenants in the database. */
    pickOwnIds(userIds: string[], db?: Knex): Promise<string[]>;
}

export interface IStorageTenants {
    /* Which of these tenants run on the scope's storage now, or could, when that isn't recorded. */
    pickRunningHere(tenantIds: string[]): Promise<Set<string>>;
}

/* Tells a tenant that runs on the storage from one that only left rows there. */
export const StorageTenants = createAbstraction<IStorageTenants>(
    "SelfHostedAuth/Sql/StorageTenants"
);

export namespace StorageTenants {
    export type Interface = IStorageTenants;
}

/* The logins' table has no tenant, so a tenant's rows are found by its users in the same database. */
export const TenantLogins = createAbstraction<ITenantLogins>("SelfHostedAuth/Sql/TenantLogins");

export namespace TenantLogins {
    export type Interface = ITenantLogins;
    export type ListPageParams = IListPageParams;
    export type Page = ITenantLoginsPage;
}
