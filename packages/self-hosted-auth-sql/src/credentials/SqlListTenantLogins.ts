import { CoreTables } from "@webiny/api-core-sql";
import WebinyError from "@webiny/error";
import { ListTenantLoginsStorageOperation } from "@webiny/self-hosted-auth";
import { CredentialsTable } from "./CredentialsTable.js";

class SqlListTenantLoginsImpl implements ListTenantLoginsStorageOperation.Interface {
    constructor(
        private table: CredentialsTable.Interface,
        private coreTables: CoreTables.Interface
    ) {}

    async execute({
        tenants,
        after,
        limit
    }: ListTenantLoginsStorageOperation.Params): Promise<ListTenantLoginsStorageOperation.Page> {
        const { users } = this.coreTables;
        await this.table.ensure();
        await users.ensure();

        const userId = `${this.table.name}.user_id`;
        const tenant = `${users.name}.tenant`;

        try {
            const query = this.table
                .query()
                .join(users.name, `${users.name}.id`, userId)
                .whereIn(tenant, tenants);
            if (after !== null) {
                query.where(userId, ">", after);
            }
            const logins: ListTenantLoginsStorageOperation.Login[] = await query
                .orderBy([userId, tenant])
                .limit(limit)
                .select({ userId, email: `${this.table.name}.email`, tenant });

            const isLast = logins.length < limit;
            return { logins, next: isLast ? null : logins[logins.length - 1].userId };
        } catch (err) {
            throw WebinyError.from(err, {
                message: "Could not list tenants' logins.",
                code: "LIST_TENANT_LOGINS_ERROR"
            });
        }
    }
}

export const SqlListTenantLogins = ListTenantLoginsStorageOperation.createImplementation({
    implementation: SqlListTenantLoginsImpl,
    dependencies: [CredentialsTable, CoreTables]
});
