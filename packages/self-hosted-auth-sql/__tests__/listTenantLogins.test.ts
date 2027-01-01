import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import knexLib from "knex";
import type { Knex } from "knex";
import { CoreTables } from "@webiny/api-core-sql";
import { TableManager } from "@webiny/api-core-sql/TableManager.js";
import { AdminUsersTable } from "@webiny/api-core-sql/adminUsers/AdminUsersTable.js";
import type { AdminUser } from "@webiny/api-core/types/users.js";
import { Container } from "@webiny/feature/api";
import { ListTenantLoginsStorageOperation } from "@webiny/self-hosted-auth";
import { CredentialsTable } from "~/credentials/CredentialsTable.js";
import { KnexCredentialsTable } from "~/credentials/CredentialsTable.js";
import { toRow } from "~/credentials/CredentialsTable.js";
import { SqlListTenantLogins } from "~/credentials/SqlListTenantLogins.js";

describe("SqlListTenantLogins", () => {
    let knex: Knex;

    afterEach(async () => {
        await knex.destroy();
    });

    it("lists the logins of the tenants' users page by page, with their tenants", async () => {
        knex = knexLib({
            client: "better-sqlite3",
            connection: { filename: ":memory:" },
            useNullAsDefault: true
        });
        const tableManager = new TableManager(knex, "test_");
        const credentials = new KnexCredentialsTable(knex, tableManager);
        const users = new AdminUsersTable(knex, tableManager);
        const container = new Container();
        container.registerInstance(CredentialsTable, credentials);
        container.registerInstance(CoreTables, { users } as CoreTables.Interface);
        container.register(SqlListTenantLogins);
        await credentials.ensure();
        await users.ensure();

        const store = async (id: string, tenant: string | null, hasLogin = true) => {
            const email = `${id}@example.com`;
            if (tenant) {
                await users.query().insert(users.toRow({ id, tenant, email } as AdminUser));
            }
            if (hasLogin) {
                const now = new Date().toISOString();
                const row = toRow({
                    userId: id,
                    email,
                    passwordHash: "hash",
                    createdOn: now,
                    updatedOn: now
                });
                await credentials.query().insert(row);
            }
        };
        await store("u1", "acme");
        await store("u2", "beta");
        await store("u3", "moved-away");
        await store("u4", "acme", false);
        await store("u5", null);
        await store("u6", "acme");

        const listLogins = container.resolve(ListTenantLoginsStorageOperation);
        const pages: ListTenantLoginsStorageOperation.Page[] = [];
        let after: string | null = null;
        do {
            const page: ListTenantLoginsStorageOperation.Page = await listLogins.execute({
                tenants: ["acme", "beta"],
                after,
                limit: 2
            });
            pages.push(page);
            after = page.next;
        } while (after !== null);

        expect(pages).toEqual([
            {
                logins: [
                    { userId: "u1", email: "u1@example.com", tenant: "acme" },
                    { userId: "u2", email: "u2@example.com", tenant: "beta" }
                ],
                next: "u2"
            },
            { logins: [{ userId: "u6", email: "u6@example.com", tenant: "acme" }], next: null }
        ]);
    });
});
