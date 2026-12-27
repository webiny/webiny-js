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
    /* Which of these users only the scope's tenant has, of all tenants in the database. */
    pickOwnIds(userIds: string[], db?: Knex): Promise<string[]>;
}

/* The logins' table has no tenant, so a tenant's rows are found by its users in the same database. */
export const TenantLogins = createAbstraction<ITenantLogins>("SelfHostedAuth/Sql/TenantLogins");

export namespace TenantLogins {
    export type Interface = ITenantLogins;
    export type ListPageParams = IListPageParams;
    export type Page = ITenantLoginsPage;
}
