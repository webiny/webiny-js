import type { Knex } from "knex";
import type { TableManager } from "./TableManager.js";
import type { TableCreator } from "./schemaMemory/ensureTable.js";
import type { TableUpgrade } from "./schemaMemory/ensureTable.js";

export interface SqlTableParams {
    knex: Knex;
    tableManager: TableManager;
    name: string;
    creator: TableCreator;
    upgrade?: TableUpgrade;
}

/* A table of a SQL storage part. Building it declares it on the manager, for the schema setup. */
export abstract class SqlTable<TRow extends object> {
    /* Creates the table on first use, unless the schema setup did. */
    public readonly ensure: () => Promise<void>;
    /* With the storage's prefix. */
    public readonly name: string;
    private readonly knex: Knex;

    protected constructor({ knex, tableManager, name, creator, upgrade }: SqlTableParams) {
        this.knex = knex;
        this.name = tableManager.resolve(name);
        this.ensure = tableManager.define(name, creator, upgrade);
    }

    public query(db: Knex = this.knex) {
        return db<TRow>(this.name);
    }
}
