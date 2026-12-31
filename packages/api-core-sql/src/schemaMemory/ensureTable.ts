import type { Knex } from "knex";
import { DatabaseConnection } from "./DatabaseConnection.js";
import type { ISchemaMemory } from "./getSchemaMemory.js";

export type TableCreator = (table: Knex.CreateTableBuilder) => void;

/**
 * Brings a table that already existed up to date (the creator only runs for new tables).
 * Must be idempotent: it runs once per process for every existing table.
 */
export type TableUpgrade = (knex: Knex, tableName: string) => Promise<void>;

export interface EnsureTableParams {
    /** The connection or transaction to check and create the table on. */
    knex: Knex;
    /** What the process knows about the tables this one belongs to. */
    memory: ISchemaMemory;
    tableName: string;
    create: TableCreator;
    upgrade?: TableUpgrade;
}

/*
 * Checks in flight, by the handle they run on (`ownerOf`), then by memory and table, so concurrent
 * first uses share one hasTable+createTable instead of racing into "table already exists".
 */
const inFlight = new WeakMap<object, Map<string, Promise<void>>>();

/*
 * Who shares a check. Never two connections: a check never settles once the kernel whose connection
 * it uses is destroyed. A transaction shares only with itself: a table it creates is visible to
 * others only once it commits, and is gone if it rolls back.
 */
const ownerOf = (knex: Knex): object => {
    return knex.isTransaction ? knex : DatabaseConnection.from(knex).identity();
};

/**
 * Creates the table if it doesn't exist yet, once per process: a table the memory knows is skipped,
 * and concurrent callers on the same handle wait for one check. What a transaction creates is
 * remembered only by `recordTable` after it commits, never here, and nothing started before the
 * memory was reset is recorded after it.
 */
export function ensureTable(params: EnsureTableParams): Promise<void> {
    const { knex, memory, tableName, create, upgrade } = params;
    if (memory.known.has(tableName)) {
        return Promise.resolve();
    }

    const generation = memory.generation;
    const key = `${memory.key}#${generation}:${tableName}`;
    const owner = ownerOf(knex);
    const checks = inFlight.get(owner) ?? new Map<string, Promise<void>>();
    inFlight.set(owner, checks);
    const pending = checks.get(key);
    if (pending) {
        return pending;
    }

    const check = createTableIfMissing(knex, tableName, create, upgrade)
        .then(() => {
            if (memory.generation === generation) {
                recordTable(knex, memory, tableName);
            }
        })
        .finally(() => {
            checks.delete(key);
        });
    checks.set(key, check);
    return check;
}

/**
 * Records that the table exists, unless `knex` is a transaction: it can still roll back, and the
 * table with it, so only a committed table is known.
 */
export function recordTable(knex: Knex, memory: ISchemaMemory, tableName: string): void {
    if (!knex.isTransaction) {
        memory.known.add(tableName);
    }
}

/**
 * Creates the table if it doesn't exist, or runs `upgrade` on it if it does. Another process (or
 * connection) may create it between the check and the create: if it exists after a failed create,
 * that's success, and that process created it with the current creator.
 */
export async function createTableIfMissing(
    knex: Knex,
    tableName: string,
    create: TableCreator,
    upgrade?: TableUpgrade
): Promise<void> {
    if (await knex.schema.hasTable(tableName)) {
        if (upgrade) {
            await upgrade(knex, tableName);
        }
        return;
    }
    try {
        await knex.schema.createTable(tableName, create);
    } catch (error) {
        if (await knex.schema.hasTable(tableName)) {
            return;
        }
        throw error;
    }
}
