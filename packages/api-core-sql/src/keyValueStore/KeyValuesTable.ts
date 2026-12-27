import type { Knex } from "knex";
import { SqlTable } from "~/SqlTable.js";
import type { TableManager } from "~/TableManager.js";

export interface IKeyValueRow {
    scopedKey: string;
    key: string;
    scope: string;
    value: string;
    expiresAt: Date | null;
}

interface KeyValue {
    key: string;
    scope: string;
    value: unknown;
    expiresAt: Date | null;
}

export class KeyValuesTable extends SqlTable<IKeyValueRow> {
    public constructor(knex: Knex, tableManager: TableManager) {
        super({
            knex,
            tableManager,
            name: "webiny_core_key_value",
            creator: table => {
                table.text("scopedKey").primary().notNullable();
                table.text("key").notNullable();
                table.text("scope").notNullable();
                table.text("value").notNullable();
                table.datetime("expiresAt");
            }
        });
    }

    public static createScopedKey(key: string, scope: string): string {
        return `${scope}:${key}`;
    }

    public static toRow({ key, scope, value, expiresAt }: KeyValue): IKeyValueRow {
        return {
            scopedKey: KeyValuesTable.createScopedKey(key, scope),
            key,
            scope,
            value: KeyValuesTable.toStoredValue(value),
            expiresAt
        };
    }

    /* JSON text, which has no `undefined`. */
    public static toStoredValue(value: unknown): string {
        return JSON.stringify(value ?? null);
    }

    public static parseValue(storedValue: string): any {
        return JSON.parse(storedValue);
    }

    /* How many of the scope's records haven't expired by `now`, without the ones with these keys. */
    public async countLive(scope: string, now: Date, exceptKeys: string[] = []): Promise<number> {
        const rows = this.query().where({ scope }).whereNotIn("key", exceptKeys);
        const [{ count }] = await KeyValuesTable.whereLive(rows, now).count({ count: "*" });
        return Number(count);
    }

    /* Narrows a query to the records that haven't expired by `now`. */
    public static whereLive<TQuery extends Knex.QueryBuilder<IKeyValueRow, any>>(
        query: TQuery,
        now: Date
    ): TQuery {
        query.where(live => live.whereNull("expiresAt").orWhere("expiresAt", ">", now));
        return query;
    }
}
