import type { Knex } from "knex";
import { getSchemaMemory } from "./schemaMemory/getSchemaMemory.js";
import { type ISchemaMemory } from "./schemaMemory/getSchemaMemory.js";
import { getConnectionKey } from "./schemaMemory/getConnectionKey.js";
import { createTableIfMissing } from "./schemaMemory/ensureTable.js";
import { ensureTable } from "./schemaMemory/ensureTable.js";
import { recordTable } from "./schemaMemory/ensureTable.js";
import { type TableCreator } from "./schemaMemory/ensureTable.js";
import { type TableUpgrade } from "./schemaMemory/ensureTable.js";

interface DefinedTable {
    creator: TableCreator;
    upgrade?: TableUpgrade;
}

export interface TableManagerOptions {
    /**
     * The schema was set up before the API took traffic (see `SqlSchemaConfig`): `ensure()` then
     * never checks for or creates a table. `setup()` still creates them. A function when it can
     * change (a server turns it on once its schema setup at start ran): read on every `ensure()`.
     */
    schemaManaged?: boolean | (() => boolean);
}

/**
 * The tables of one SQL storage part (core, audit logs, login) on one connection. Built wherever the
 * storage is built, which is once per request: it holds no state of its own. What it learns (which
 * tables exist) is kept for the process, in one memory per connection and table prefix, so a new
 * instance doesn't check a table again and a long-running server keeps one entry per connection, not
 * one per request.
 */
export class TableManager {
    private readonly knex: Knex;
    private readonly prefix: string;
    private readonly schemaManaged: () => boolean;
    /* Tables declared by the storage operations using this manager, for schema setup. */
    private readonly defined = new Map<string, DefinedTable>();
    private memoryOfTables?: ISchemaMemory;

    constructor(knex: Knex, prefix: string = "", options: TableManagerOptions = {}) {
        this.knex = knex;
        this.prefix = prefix ? `${prefix}_` : "";
        const schemaManaged = options.schemaManaged;
        this.schemaManaged =
            typeof schemaManaged === "function" ? schemaManaged : () => schemaManaged === true;
    }

    /** Forgets which tables this connection has (test setups drop all tables between tests). */
    public reset(): void {
        this.memory.reset();
    }

    /**
     * Declares a table and returns the function that ensures it on first use. Declared tables are
     * created together by `setup()` (schema setup). `upgrade` brings a table that already existed up
     * to date, for example with an index added after it was created.
     */
    public define(
        tableName: string,
        creator: TableCreator,
        upgrade?: TableUpgrade
    ): () => Promise<void> {
        this.defined.set(tableName, { creator, upgrade });
        return () => this.ensure(tableName, creator, upgrade);
    }

    /* Creates every declared table that doesn't exist yet. Runs at schema setup. */
    public async setup(): Promise<void> {
        for (const [tableName, { creator, upgrade }] of this.defined) {
            const resolved = this.resolve(tableName);
            // Nothing checked before a reset is recorded after it (as in `ensureTable`).
            const generation = this.memory.generation;
            await createTableIfMissing(this.knex, resolved, creator, upgrade);
            if (this.memory.generation === generation) {
                recordTable(this.knex, this.memory, resolved);
            }
        }
    }

    public resolve(tableName: string): string {
        return `${this.prefix}${tableName}`;
    }

    public async ensure(
        tableName: string,
        creator: TableCreator,
        upgrade?: TableUpgrade
    ): Promise<void> {
        if (this.schemaManaged()) {
            return;
        }
        await ensureTable({
            knex: this.knex,
            memory: this.memory,
            tableName: this.resolve(tableName),
            create: creator,
            upgrade
        });
    }

    /* Made on first use: a schema-managed manager never needs it. */
    private get memory(): ISchemaMemory {
        this.memoryOfTables ??= getSchemaMemory(
            `core.sql.tables:${getConnectionKey(this.knex)}:${this.prefix}`
        );
        return this.memoryOfTables;
    }
}
