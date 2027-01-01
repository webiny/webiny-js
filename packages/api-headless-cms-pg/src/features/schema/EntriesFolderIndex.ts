import type { Knex } from "knex";
import type { PgSchema } from "./abstractions.js";

/*
 * - `leftover`: a build of it failed or was stopped. Every write updates it, and no query can use it.
 * - `building`: another process is at it.
 */
type State = "missing" | "ready" | "building" | "leftover";

/* A deadlock with another process that builds it, and two ways to find it already there. */
const LOST_RACES = ["40P01", "23505", "42P07"];
const ATTEMPTS = 5;

/*
 * The index of the entries table for what is in a folder, whatever its model. A move of a tenant asks
 * it before it deletes a folder, while it holds locks on entries that are in use. The search table can't
 * answer it: an entry that came before its model has no rows there.
 *
 * Nothing but speed depends on it.
 */
export class EntriesFolderIndex {
    private readonly name: string;

    private constructor(private readonly table: string) {
        this.name = `${table}_folder`;
    }

    public static of({ entries }: PgSchema.Tables): EntriesFolderIndex {
        return new EntriesFolderIndex(entries);
    }

    /* For a new table: on one with entries, no entry could be saved until the transaction ends. */
    public createSql(): string {
        return `CREATE INDEX IF NOT EXISTS ${this.definition()}`;
    }

    /*
     * For a table that can have entries already: they can be saved meanwhile. Postgres refuses this in a
     * transaction. When another process is building the index, it isn't waited for.
     */
    public async build(knex: Knex): Promise<void> {
        for (let attempt = 1; ; attempt++) {
            const state = await this.readState(knex);
            if (state === "ready" || state === "building") {
                return;
            }
            try {
                if (state === "leftover") {
                    await knex.raw(`DROP INDEX CONCURRENTLY IF EXISTS "${this.name}"`);
                }
                await knex.raw(`CREATE INDEX CONCURRENTLY IF NOT EXISTS ${this.definition()}`);
                return;
            } catch (error) {
                const { code } = error as { code?: string };
                if (attempt === ATTEMPTS || !code || !LOST_RACES.includes(code)) {
                    throw error;
                }
            }
        }
    }

    private definition(): string {
        return `"${this.name}" ON "${this.table}" (tenant, (data->'location'->>'folderId')) WHERE is_latest`;
    }

    /* `index_relid` is hidden from a user that isn't the one building it. */
    private async readState(knex: Knex): Promise<State> {
        const result = await knex.raw<{ rows: { is_valid: boolean; is_building: boolean }[] }>(
            `SELECT i.indisvalid AS is_valid, EXISTS (
                 SELECT 1
                 FROM pg_stat_progress_create_index p
                 JOIN pg_locks l ON l.pid = p.pid AND l.relation = i.indrelid
                 WHERE p.datname = current_database()
                     AND (p.index_relid IS NULL OR p.index_relid = i.indexrelid)
             ) AS is_building
             FROM pg_index i
             WHERE i.indexrelid = to_regclass(?)`,
            [`"${this.name}"`]
        );
        const [index] = result.rows;
        if (!index) {
            return "missing";
        }
        if (index.is_valid) {
            return "ready";
        }
        return index.is_building ? "building" : "leftover";
    }
}
