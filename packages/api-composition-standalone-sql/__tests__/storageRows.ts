import type { Knex } from "knex";

const isPostgres = (knex: Knex): boolean => knex.client.dialect === "postgresql";

/** Every table of the database, with its columns. */
export const listTables = async (knex: Knex): Promise<Record<string, string[]>> => {
    const tables: Record<string, string[]> = {};
    if (isPostgres(knex)) {
        const result = await knex.raw(
            `SELECT table_name, column_name FROM information_schema.columns
             WHERE table_schema = 'public' ORDER BY table_name, ordinal_position`
        );
        for (const row of result.rows as { table_name: string; column_name: string }[]) {
            (tables[row.table_name] ??= []).push(row.column_name);
        }
        return tables;
    }
    const names = await knex.raw(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
    );
    for (const { name } of names as { name: string }[]) {
        const columns = await knex.raw(`PRAGMA table_info("${name}")`);
        tables[name] = (columns as { name: string }[]).map(column => column.name);
    }
    return tables;
};

/** The columns that say which tenant a row is of. */
const TENANT_COLUMNS = ["tenant", "tenant_id", "tenantId"];

/**
 * How many rows of each tenant each table holds, for every table with a tenant column:
 * `{ table: { tenant: count } }`. Tables with no rows of any tenant are left out.
 */
export const rowsByTenant = async (knex: Knex): Promise<Record<string, Record<string, number>>> => {
    const tables = await listTables(knex);
    const counts: Record<string, Record<string, number>> = {};
    for (const [table, columns] of Object.entries(tables)) {
        const column = TENANT_COLUMNS.find(name => columns.includes(name));
        if (!column) {
            continue;
        }
        const rows = (await knex(table)
            .select(knex.raw(`"${column}" AS tenant`))
            .count({ n: "*" })
            .groupBy(column)) as { tenant: string; n: number | string }[];
        for (const row of rows) {
            (counts[table] ??= {})[row.tenant] = Number(row.n);
        }
    }
    return counts;
};

/** The tables holding rows of a tenant. */
export const tablesWithTenant = (
    counts: Record<string, Record<string, number>>,
    tenant: string
): string[] => {
    return Object.entries(counts)
        .filter(([, byTenant]) => (byTenant[tenant] ?? 0) > 0)
        .map(([table]) => table)
        .sort();
};
