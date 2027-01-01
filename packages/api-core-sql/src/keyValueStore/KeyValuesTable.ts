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

export interface IListedKeyValue extends Pick<IKeyValueRow, "key" | "value" | "expiresAt"> {
    collection: string | null;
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

    /* These records of the scope, whether they have expired or not. `lock` is for a transaction. */
    public async listWithCollection(
        keys: string[],
        scope: string,
        collections: { readonly name: string },
        { db, lock = false }: { db?: Knex; lock?: boolean } = {}
    ): Promise<IListedKeyValue[]> {
        const query = this.query(db)
            .leftJoin({ c: collections.name }, "c.scopedKey", `${this.name}.scopedKey`)
            .whereIn(
                `${this.name}.scopedKey`,
                keys.map(key => KeyValuesTable.createScopedKey(key, scope))
            )
            .select(
                `${this.name}.key`,
                `${this.name}.value`,
                `${this.name}.expiresAt`,
                "c.collection"
            );
        if (lock) {
            query.forUpdate(this.name);
        }
        const rows: IListedKeyValue[] = await query;
        return rows;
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
