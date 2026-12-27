import type { Knex } from "knex";
import { KeyValuesTable } from "./KeyValuesTable.js";
import { SqlTable } from "~/SqlTable.js";
import type { TableManager } from "~/TableManager.js";

export interface IKeyValueCollectionRow {
    scopedKey: string;
    scope: string;
    collection: string;
    key: string;
}

/*
 * Which collection each listable record belongs to. A table of its own because `ensure` only creates
 * tables, so an existing key-value table cannot gain a column, and because a record in no collection,
 * like most of them, then costs nothing here.
 */
export class KeyValueCollectionsTable extends SqlTable<IKeyValueCollectionRow> {
    public constructor(knex: Knex, tableManager: TableManager) {
        super({
            knex,
            tableManager,
            name: "webiny_core_key_value_collection",
            creator: table => {
                table.text("scopedKey").primary().notNullable();
                table.text("scope").notNullable();
                table.text("collection").notNullable();
                table.text("key").notNullable();
                table.index(["scope", "collection"]);
            }
        });
    }

    public static toRow(member: Omit<IKeyValueCollectionRow, "scopedKey">): IKeyValueCollectionRow {
        const { key, scope, collection } = member;
        const scopedKey = KeyValuesTable.createScopedKey(key, scope);
        return { scopedKey, scope, collection, key };
    }
}
