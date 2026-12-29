import type { Knex } from "knex";
import type { AdminUser } from "@webiny/api-core/types/users.js";
import { CoreTable } from "~/CoreTable.js";
import type { CoreRow } from "~/CoreTable.js";
import type { TableManager } from "~/TableManager.js";

export interface IAdminUserRow extends CoreRow {
    email: string;
}

const UNIQUE_COLUMNS = ["email"];

export class AdminUsersTable extends CoreTable<AdminUser, IAdminUserRow> {
    public static readonly NAME = "webiny_core_admin_users";

    public constructor(knex: Knex, tableManager: TableManager) {
        // Finds a user's records in several tenants.
        const idIndexName = `${tableManager.resolve(AdminUsersTable.NAME)}_id_index`;

        super({
            knex,
            tableManager,
            name: AdminUsersTable.NAME,
            uniqueColumns: UNIQUE_COLUMNS,
            creator: table => {
                CoreTable.defineColumns(table, UNIQUE_COLUMNS);
                table.index(["id"], idIndexName);
            },
            upgrade: async (knex, tableName) => {
                // Tables created before the index existed.
                await knex.raw("CREATE INDEX IF NOT EXISTS ?? ON ?? (??)", [
                    idIndexName,
                    tableName,
                    "id"
                ]);
            }
        });
    }

    public override toRow(user: AdminUser): IAdminUserRow {
        return {
            id: user.id,
            tenant: user.tenant,
            email: user.email,
            data: JSON.stringify(user)
        };
    }
}
