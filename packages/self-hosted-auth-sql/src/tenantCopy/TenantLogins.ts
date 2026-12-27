import type { Knex } from "knex";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { CoreTables } from "@webiny/api-core-sql";
import { KnexClient } from "@webiny/api-core-sql";
import { IndexOrderedQuery } from "@webiny/api-core-sql/query/IndexOrderedQuery.js";
import { TenantLogins } from "./abstractions.js";
import { CredentialsTable } from "~/credentials/CredentialsTable.js";

class SqlTenantLoginsImpl implements TenantLogins.Interface {
    public constructor(
        private readonly knex: KnexClient.Interface,
        private readonly credentials: CredentialsTable.Interface,
        private readonly coreTables: CoreTables.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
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
        const rows: CredentialsTable.Row[] = await this.credentials
            .query()
            .whereIn("user_id", userIds)
            .orderBy("user_id");
        return { rows, next: userIds.length < limit ? null : userIds[userIds.length - 1] };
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
    dependencies: [KnexClient, CredentialsTable, CoreTables, ScopeTenant]
});
