import type { Knex } from "knex";
import type { StorageRole } from "@webiny/api-core/types/security.js";
import { CoreTable } from "~/CoreTable.js";
import type { CoreRow } from "~/CoreTable.js";
import type { TableManager } from "~/TableManager.js";

export interface IRoleRow extends CoreRow {
    slug: string;
}

export class RolesTable extends CoreTable<StorageRole, IRoleRow> {
    /* Every installed tenant has roles, so it shows whose data a database holds. */
    public static readonly NAME = "webiny_core_roles";

    public constructor(knex: Knex, tableManager: TableManager) {
        super({
            knex,
            tableManager,
            name: RolesTable.NAME,
            creator: table => CoreTable.defineColumns(table, ["slug"])
        });
    }

    public override toRow(role: StorageRole): IRoleRow {
        return {
            id: role.id,
            tenant: role.tenant,
            slug: role.slug,
            data: JSON.stringify(role)
        };
    }
}
