import type { Knex } from "knex";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { CoreTables } from "@webiny/api-core-sql";
import { KnexClient } from "@webiny/api-core-sql";
import { IndexOrderedQuery } from "@webiny/api-core-sql/query/IndexOrderedQuery.js";
import { LoginEmailsRepository } from "@webiny/self-hosted-auth/api/features/LoginDirectory/index.js";
import { StorageTenants } from "./abstractions.js";
import { TenantLogins } from "./abstractions.js";
import { CredentialsTable } from "~/credentials/CredentialsTable.js";

class SqlTenantLoginsImpl implements TenantLogins.Interface {
    public constructor(
        private readonly knex: KnexClient.Interface,
        private readonly credentials: CredentialsTable.Interface,
        private readonly coreTables: CoreTables.Interface,
        private readonly scopeTenant: ScopeTenant.Interface,
        private readonly loginEmails: LoginEmailsRepository.Interface,
        private readonly storageTenants: StorageTenants.Interface
    ) {}

    public async ensureTables(): Promise<void> {
        await this.credentials.ensure();
        await this.coreTables.users.ensure();
    }

    public async listPage({
        after,
        limit
    }: TenantLogins.ListPageParams): Promise<TenantLogins.Page> {
        const userIds = await this.listUserIds(after, limit);
        const rows = await this.listRows(userIds);
        return { rows, next: userIds.length < limit ? null : userIds[userIds.length - 1] };
    }

    public async listByUserIds(userIds: string[]): Promise<CredentialsTable.Row[]> {
        const tenant = this.scopeTenant.getId();
        const users: Array<{ id: string; tenant: string }> = await this.coreTables.users
            .query()
            .whereIn("id", userIds)
            .select("id", "tenant");
        return this.listRows(users.filter(user => user.tenant === tenant).map(user => user.id));
    }

    public async pickSharedIds(userIds: string[], db?: Knex): Promise<string[]> {
        return this.coreTables.users
            .query(db)
            .whereIn("id", userIds)
            .whereNot("tenant", this.scopeTenant.getId())
            .distinct("id")
            .pluck("id");
    }

    public queryOwn(): Knex.QueryBuilder<CredentialsTable.Row> {
        const tenant = this.scopeTenant.getId();
        const { users } = this.coreTables;
        const inAnotherTenant = users
            .query()
            .whereRaw("?? = ??", [`${users.name}.id`, `${this.credentials.name}.user_id`])
            .whereNot({ tenant });
        return this.credentials
            .query()
            .whereIn("user_id", users.query().where({ tenant }).select("id"))
            .whereNotExists(inAnotherTenant);
    }

    public async pickLeftoverIds(logins: CredentialsTable.Row[]): Promise<string[]> {
        const ownIds: string[] = [];
        for (const { email, user_id } of logins) {
            const tenantId = await this.loginEmails.getTenantId(email);
            if (tenantId.isFail()) {
                throw tenantId.error;
            }
            if (tenantId.value === this.scopeTenant.getId()) {
                ownIds.push(user_id);
            }
        }
        /*
         * From before root's map, two tenants can have the same email on different storages. The map
         * gives it to one of them, and the other one's login is still a login of a tenant in use.
         */
        const users: Array<{ id: string; tenant: string }> = await this.coreTables.users
            .query()
            .whereIn("id", ownIds)
            .select("id", "tenant");
        const tenantIds = [...new Set(users.map(user => user.tenant))];
        const running = await this.storageTenants.pickRunningHere(tenantIds);
        const inUse = new Set(users.filter(user => running.has(user.tenant)).map(user => user.id));
        return ownIds.filter(id => !inUse.has(id));
    }

    /*
     * Finds the users by their id alone, which has an index. Postgres would read all of the tenant's
     * users instead if the query named the tenant in a condition on the rows.
     */
    public pickOwnIds(userIds: string[], db?: Knex): Promise<string[]> {
        return this.coreTables.users
            .query(db)
            .whereIn("id", userIds)
            .groupBy("id")
            .havingRaw("bool_and(tenant = ?)", [this.scopeTenant.getId()])
            .pluck("id");
    }

    private async listRows(userIds: string[]): Promise<CredentialsTable.Row[]> {
        const rows: CredentialsTable.Row[] = await this.credentials
            .query()
            .whereIn("user_id", userIds)
            .orderBy("user_id");
        return rows;
    }

    private listUserIds(after: string | null, limit: number): Promise<string[]> {
        return new IndexOrderedQuery(this.knex.client).run(async trx => {
            const query = this.coreTables.users
                .query(trx)
                .where("tenant", this.scopeTenant.getId());
            if (after !== null) {
                query.where("id", ">", after);
            }
            const ids: string[] = await query.orderBy("id").limit(limit).pluck("id");
            return ids;
        });
    }
}

export const SqlTenantLogins = TenantLogins.createImplementation({
    implementation: SqlTenantLoginsImpl,
    dependencies: [
        KnexClient,
        CredentialsTable,
        CoreTables,
        ScopeTenant,
        LoginEmailsRepository,
        StorageTenants
    ]
});
