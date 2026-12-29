import type { Knex } from "knex";
import type { StorageTeam } from "@webiny/api-core/types/security.js";
import { CoreTable } from "~/CoreTable.js";
import type { CoreRow } from "~/CoreTable.js";
import type { TableManager } from "~/TableManager.js";

export interface ITeamRow extends CoreRow {
    slug: string;
}

const UNIQUE_COLUMNS = ["slug"];

export class TeamsTable extends CoreTable<StorageTeam, ITeamRow> {
    public static readonly NAME = "webiny_core_teams";

    public constructor(knex: Knex, tableManager: TableManager) {
        super({
            knex,
            tableManager,
            name: TeamsTable.NAME,
            uniqueColumns: UNIQUE_COLUMNS,
            creator: table => CoreTable.defineColumns(table, UNIQUE_COLUMNS)
        });
    }

    public override toRow(team: StorageTeam): ITeamRow {
        return {
            id: team.id,
            tenant: team.tenant,
            slug: team.slug,
            data: JSON.stringify(team)
        };
    }
}
