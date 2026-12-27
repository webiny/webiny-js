import type { Knex } from "knex";
import type { AdminUser } from "@webiny/api-core/types/users.js";
import { CoreTable } from "~/CoreTable.js";
import type { CoreRow } from "~/CoreTable.js";
import type { TableManager } from "~/TableManager.js";

export interface IAdminUserRow extends CoreRow {
    email: string;
}

export class AdminUsersTable extends CoreTable<AdminUser, IAdminUserRow> {
    public static readonly NAME = "webiny_core_admin_users";

    public constructor(knex: Knex, tableManager: TableManager) {
        // The user→tenant index: finds every tenant's record of one user.
        const idIndexName = `${tableManager.resolve(AdminUsersTable.NAME)}_id_index`;

        super({
            knex,
            tableManager,
            name: AdminUsersTable.NAME,
            creator: table => {
                CoreTable.defineColumns(table, ["email"]);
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
