import type { Knex } from "knex";
import type { StorageApiKey } from "@webiny/api-core/types/security.js";
import { CoreTable } from "~/CoreTable.js";
import type { CoreRow } from "~/CoreTable.js";
import type { TableManager } from "~/TableManager.js";

export interface IApiKeyRow extends CoreRow {
    token: string;
    slug: string;
}

const UNIQUE_COLUMNS = ["token", "slug"];

export class ApiKeysTable extends CoreTable<StorageApiKey, IApiKeyRow> {
    public constructor(knex: Knex, tableManager: TableManager) {
        super({
            knex,
            tableManager,
            name: "webiny_core_api_keys",
            uniqueColumns: UNIQUE_COLUMNS,
            creator: table => CoreTable.defineColumns(table, UNIQUE_COLUMNS)
        });
    }

    public override toRow(apiKey: StorageApiKey): IApiKeyRow {
        return {
            id: apiKey.id,
            tenant: apiKey.tenant,
            token: apiKey.token,
            slug: apiKey.slug,
            data: JSON.stringify(apiKey)
        };
    }
}
