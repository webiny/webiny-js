import { getConnectionKey } from "@webiny/api-core-sql";
import { getSchemaMemory } from "@webiny/api-core-sql";
import { KnexClient } from "@webiny/api-core-sql";
import { SqlSchemaConfig } from "@webiny/api-core-sql";
import { type ISchemaMemory } from "@webiny/api-core-sql";
import { TableNameResolver } from "@webiny/api-headless-cms-sql/features/tableNameResolver/abstractions.js";
import { PgSchema as Abstraction } from "./abstractions.js";
import { createSchemaSql } from "./createSchemaSql.js";
import { PgStorageConfig } from "~/features/config/abstractions.js";
import { scopeCache } from "~/features/scopes/scopeCache.js";
import { clearEstimateCache } from "~/features/search/estimateCache.js";

class PgSchemaImpl implements Abstraction.Interface {
    private readonly tables: Abstraction.Tables;
    /*
     * Whether this process has created the tables. Process-wide rather than per instance: the
     * module is registered per request, with the project's extensions.
     */
    private readonly memory: ISchemaMemory;

    public constructor(
        private readonly knex: KnexClient.Interface,
        tableNameResolver: TableNameResolver.Interface,
        private readonly config: PgStorageConfig.Interface,
        private readonly schemaConfig?: SqlSchemaConfig.Interface
    ) {
        this.tables = {
            entries: tableNameResolver.resolve("entries"),
            search: tableNameResolver.resolve("search"),
            scopes: tableNameResolver.resolve("scopes"),
            values: tableNameResolver.resolve("values"),
            valueDeltas: tableNameResolver.resolve("value_deltas")
        };
        // One memory per database and table set. Test setups drop all tables between tests and reset
        // every memory; the caches go with it.
        const memoryKey = `cms.pg.schema:${getConnectionKey(knex.client)}:${this.tables.search}`;
        this.memory = getSchemaMemory(memoryKey, () => {
            scopeCache.clear();
            clearEstimateCache();
        });
    }

    public getTables(): Abstraction.Tables {
        return this.tables;
    }

    public reset(): void {
        this.memory.reset();
    }

    public ensure(): Promise<void> {
        if (this.schemaConfig?.isManaged()) {
            // Set up before the API took traffic: no DDL (and no advisory lock) on a cold start.
            return Promise.resolve();
        }
        return this.memory.once(() => this.create());
    }

    public setup(): Promise<void> {
        return this.create();
    }

    private async create(): Promise<void> {
        const statements = createSchemaSql(this.tables, { slotIndexes: this.config.slotIndexes });
        await this.knex.client.transaction(async trx => {
            // Serialize DDL across processes; IF NOT EXISTS alone races on catalog inserts.
            await trx.raw("SELECT pg_advisory_xact_lock(hashtext(?))", [this.tables.search]);
            for (const sql of statements) {
                await trx.raw(sql);
            }
        });
    }
}

export const PgSchemaManager = Abstraction.createImplementation({
    implementation: PgSchemaImpl,
    dependencies: [
        KnexClient,
        TableNameResolver,
        PgStorageConfig,
        [SqlSchemaConfig, { optional: true }]
    ]
});
