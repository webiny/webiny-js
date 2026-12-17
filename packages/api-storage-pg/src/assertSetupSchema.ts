import type { Knex } from "knex";
import type { PgSchema } from "./PgSchema.js";

/**
 * Before a storage's schema setup creates anything: its configured schema must exist, and the
 * session's `current_schema()`, where Postgres creates unqualified tables, must be that schema. It
 * isn't when the `search_path` didn't reach the session (a pooler that dropped it) or the user may
 * not use the schema (Postgres then skips it in the `search_path`). Either way the tables would land
 * elsewhere, e.g. in `public`, so the setup stops instead.
 *
 * Both setups run it: the standalone server's at start (`createPgStorage`), and the AWS schema-setup
 * event's (`@webiny/api-composition-aws-pg`), which opens its own connections.
 */
export const assertSetupSchema = async (knex: Knex, pgSchema: PgSchema): Promise<void> => {
    const schema = pgSchema.toString();
    const result = await knex.raw(
        "select current_schema() as current, exists (select 1 from pg_namespace where nspname = ?) as found",
        [schema]
    );
    const row = (result.rows?.[0] ?? {}) as { current: string | null; found: boolean };
    if (!row.found) {
        throw new Error(
            `The schema "${schema}" doesn't exist in the database. Create it, owned by the role the schema setup logs in as, before deploying or starting the server (see your Postgres provider's one-time role setup).`
        );
    }
    if (row.current !== schema) {
        throw new Error(
            `The schema setup's session would create its tables in ${row.current ? `"${row.current}"` : "no schema"}, not in "${schema}". Check that the connection sends the schema as its search_path and that the setup's role may use the schema (USAGE and CREATE).`
        );
    }
};
