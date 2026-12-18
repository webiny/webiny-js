import { afterEach, beforeEach, describe, expect, it } from "vitest";
import knexLib, { type Knex } from "knex";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { ServiceDiscovery } from "@webiny/api-core/features/serviceDiscovery/index.js";
import { readPgConnectionEnv } from "@webiny/api-storage-pg";
import { createAwsPgApiHandler, SQL_SCHEMA_SETUP_EVENT_IDENTIFIER } from "~/index.js";
import { postgresModules } from "./startPglite.js";

/**
 * A storage whose connection names its schema (`WEBINY_PG_SCHEMA`, sent at connect as its
 * `search_path`): the schema setup checks, before it creates anything, that the schema exists and
 * that its session would create the tables there, so tables never land in `public` by mistake.
 */

const SCHEMA = "webiny_s1";

const startPglite = async () => {
    const db = await PGlite.create();
    const server = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1", maxConnections: 1 });
    await server.start();
    const port = (server as unknown as { port: number }).port;

    const clients: Knex[] = [];
    /* A connection with the given `WEBINY_PG_*` settings on top, as `createLambdaPgConnection` reads them. */
    const createKnex = (env: Record<string, string> = {}): Knex => {
        const knex = knexLib({
            client: "pg",
            connection: {
                host: "127.0.0.1",
                port,
                user: "postgres",
                password: "postgres",
                database: "postgres",
                ...readPgConnectionEnv(env).connection
            },
            pool: {
                min: 0,
                max: 1,
                // PGlite's socket server ignores the startup `options` the schema goes in, which a
                // Postgres server (and a pooler such as Supavisor) applies: this does what the server would.
                afterCreate: (
                    connection: { query(sql: string, done: (error?: Error) => void): void },
                    done: (error: Error | undefined, connection: unknown) => void
                ) => {
                    if (!env.WEBINY_PG_SCHEMA) {
                        done(undefined, connection);
                        return;
                    }
                    connection.query(`set search_path to ${env.WEBINY_PG_SCHEMA}`, error => {
                        done(error, connection);
                    });
                }
            }
        });
        clients.push(knex);
        return knex;
    };

    /* Runs one statement on a connection of its own, and closes it: PGlite serves one at a time. */
    const exec = async (sql: string) => {
        const knex = createKnex();
        try {
            await knex.raw(sql);
        } finally {
            await knex.destroy();
        }
    };

    const tablesIn = async (schema: string): Promise<string[]> => {
        const knex = createKnex();
        try {
            const result = await knex.raw(
                "select tablename from pg_tables where schemaname = ? order by tablename",
                [schema]
            );
            return result.rows.map((row: { tablename: string }) => row.tablename);
        } finally {
            await knex.destroy();
        }
    };

    /* The schema-setup event, with the setup's connection opened with `setupEnv`. */
    const runSchemaSetupEvent = async (setupEnv: Record<string, string>) => {
        const handler = createAwsPgApiHandler({
            extensions: () => postgresModules as never,
            knex: createKnex(),
            createSetupKnex: () => createKnex(setupEnv)
        });
        const result = await handler({ [SQL_SCHEMA_SETUP_EVENT_IDENTIFIER]: {} });
        return result.done as string[];
    };

    const stop = async () => {
        await Promise.all(clients.map(knex => knex.destroy()));
        await server.stop();
        await db.close();
    };

    return { createKnex, exec, tablesIn, runSchemaSetupEvent, stop };
};

describe("the schema setup of a storage that names its schema", () => {
    let pglite: Awaited<ReturnType<typeof startPglite>> | undefined;
    const original = process.env.WEBINY_PG_SCHEMA;

    beforeEach(() => {
        // The default storage's schema, as the deploy sets it on the function.
        process.env.WEBINY_PG_SCHEMA = SCHEMA;
    });

    afterEach(async () => {
        if (original === undefined) {
            delete process.env.WEBINY_PG_SCHEMA;
        } else {
            process.env.WEBINY_PG_SCHEMA = original;
        }
        ServiceDiscovery.clear();
        await pglite?.stop();
        pglite = undefined;
    });

    it("creates every table in that schema, and none in public", async () => {
        pglite = await startPglite();
        await pglite.exec(`create schema ${SCHEMA}`);

        const done = await pglite.runSchemaSetupEvent({ WEBINY_PG_SCHEMA: SCHEMA });

        expect(done).toEqual(expect.arrayContaining(["core", "cms", "aco"]));
        expect((await pglite.tablesIn(SCHEMA)).length).toBeGreaterThan(10);
        expect(await pglite.tablesIn("public")).toEqual([]);
    });

    it("refuses a schema that doesn't exist, and creates nothing", async () => {
        pglite = await startPglite();

        await expect(pglite.runSchemaSetupEvent({ WEBINY_PG_SCHEMA: SCHEMA })).rejects.toThrow(
            `The schema "${SCHEMA}" doesn't exist in the database.`
        );
        expect(await pglite.tablesIn("public")).toEqual([]);
    });

    it("refuses a session whose search_path doesn't reach the schema, and creates nothing", async () => {
        pglite = await startPglite();
        await pglite.exec(`create schema ${SCHEMA}`);

        // The connection didn't send the schema (e.g. a pooler dropped it): the server's default.
        await expect(pglite.runSchemaSetupEvent({})).rejects.toThrow(
            `The schema setup's session would create its tables in "public", not in "${SCHEMA}".`
        );
        expect(await pglite.tablesIn("public")).toEqual([]);
        expect(await pglite.tablesIn(SCHEMA)).toEqual([]);
    });

    it("leaves a storage that names no schema unchecked, as before", async () => {
        delete process.env.WEBINY_PG_SCHEMA;
        pglite = await startPglite();

        await pglite.runSchemaSetupEvent({});

        expect((await pglite.tablesIn("public")).length).toBeGreaterThan(10);
    });
});
