import { afterEach, describe, expect, it, vi } from "vitest";
import knexLib, { type Knex } from "knex";
import { Container } from "@webiny/di";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { TenantStorages } from "@webiny/api-core/features/tenancy/TenantStorages/TenantStorages.js";
import { ServiceDiscovery } from "@webiny/api-core/features/serviceDiscovery/index.js";
import { RequestStorage } from "@webiny/api-core";
import {
    runSqlSchemaSetups,
    SqlSchemaSetup,
    SqlSchemaSetupRunner,
    type ISqlSchemaSetupRequest
} from "@webiny/api-core-sql";
import {
    createPgStorage,
    createPgTenantStorages,
    PgSchema,
    readPgConnectionEnv,
    TENANT_STORAGES_ENV
} from "~/index.js";

/**
 * A storage's schema setup on a server (the standalone API at start), for a database whose tables
 * live in a schema of their own (`WEBINY_PG_SCHEMA`) and whose setup logs in elsewhere than the API
 * (`WEBINY_PG_SETUP_*`, e.g. a pooler's session port as the schema's owner): an extra storage takes
 * both from its entry in `WEBINY_TENANT_STORAGES`, as the default storage does from the env. Before
 * the setup creates anything on a connection of its own, it checks that the schema exists and is
 * the one its session creates tables in.
 */

const SCHEMA = "webiny_s1";

/* A PGlite on a port: one Postgres server, one connection at a time. */
const startPglite = async () => {
    const db = await PGlite.create();
    const server = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1", maxConnections: 4 });
    await server.start();
    const port = (server as unknown as { port: number }).port;
    const clients: Knex[] = [];

    /*
     * A connection with `WEBINY_PG_*` settings, as `createPgConnection` reads them. PGlite's socket
     * server ignores the startup `options` the schema goes in, which Postgres (and a pooler such as
     * Supavisor) applies: `afterCreate` does what the server would.
     */
    const connect = (settings: Record<string, string> = {}): Knex => {
        const { connection } = readPgConnectionEnv({
            WEBINY_PG_HOST: "127.0.0.1",
            WEBINY_PG_PORT: String(port),
            WEBINY_PG_USER: "postgres",
            WEBINY_PG_PASSWORD: "postgres",
            WEBINY_PG_DATABASE: "postgres",
            ...settings
        });
        const knex = knexLib({
            client: "pg",
            connection,
            pool: {
                min: 0,
                max: 1,
                afterCreate: (
                    conn: { query(sql: string, done: (error?: Error) => void): void },
                    done: (error: Error | undefined, conn: unknown) => void
                ) => {
                    if (!settings.WEBINY_PG_SCHEMA) {
                        done(undefined, conn);
                        return;
                    }
                    conn.query(`set search_path to ${settings.WEBINY_PG_SCHEMA}`, error => {
                        done(error, conn);
                    });
                }
            }
        });
        clients.push(knex);
        return knex;
    };

    /* Runs one statement on a connection of its own, and closes it. */
    const exec = async (sql: string, bindings: string[] = []) => {
        const knex = connect();
        try {
            return await knex.raw(sql, bindings);
        } finally {
            await knex.destroy();
        }
    };

    const tablesIn = async (schema: string): Promise<string[]> => {
        const result = await exec("select tablename from pg_tables where schemaname = ?", [schema]);
        return result.rows.map((row: { tablename: string }) => row.tablename);
    };

    const stop = async () => {
        await Promise.all(clients.map(client => client.destroy()));
        await server.stop();
        await db.close();
    };

    return { port, connect, exec, tablesIn, stop };
};

type Pglite = Awaited<ReturnType<typeof startPglite>>;

/** Stands in for the CMS module's step, which `<HeadlessCmsPg />` registers. */
class CmsStepImpl implements SqlSchemaSetup.Interface {
    public readonly name = "cms";
    public async setup(): Promise<void> {}
}

const CmsStep = SqlSchemaSetup.createImplementation({
    implementation: CmsStepImpl,
    dependencies: []
});

/* The transport's root, as far as the storages go: it says which one is the default. */
const createRoot = (): Container => {
    const root = new Container();
    root.register(TenantStorages).inSingletonScope();
    return root;
};

/* What a request registers, as far as the storage goes, plus the CMS step. */
const request: ISqlSchemaSetupRequest = {
    async register(container, options) {
        if (options?.backend) {
            await options.backend.registerScope(container);
        } else {
            for (const storage of container.resolveAll(RequestStorage)) {
                await storage.register(container);
            }
        }
        container.register(CmsStep);
    }
};

const MISSING_SCHEMA = `The schema "${SCHEMA}" doesn't exist in the database.`;
const WRONG_SCHEMA = `The schema setup's session would create its tables in "public", not in "${SCHEMA}".`;

describe("a Postgres storage's schema setup in its schema", () => {
    const started: Pglite[] = [];
    const start = async () => {
        const pglite = await startPglite();
        started.push(pglite);
        return pglite;
    };

    afterEach(async () => {
        vi.unstubAllEnvs();
        ServiceDiscovery.clear();
        await Promise.all(started.splice(0).map(pglite => pglite.stop()));
    });

    describe("createPgStorage", () => {
        it("creates the tables in the schema when it exists and the session is in it", async () => {
            const db = await start();
            await db.exec(`create schema ${SCHEMA}`);
            const root = createRoot();
            createPgStorage({
                knex: db.connect({ WEBINY_PG_SCHEMA: SCHEMA }),
                schema: PgSchema.parse(SCHEMA)
            }).register(root);

            await runSqlSchemaSetups({ root, request });

            expect(await db.tablesIn(SCHEMA)).toContain("webiny_core_tenants");
            expect(await db.tablesIn("public")).toEqual([]);
        });

        it("stops before creating any table when the schema doesn't exist", async () => {
            const db = await start();
            const root = createRoot();
            createPgStorage({
                knex: db.connect({ WEBINY_PG_SCHEMA: SCHEMA }),
                schema: PgSchema.parse(SCHEMA)
            }).register(root);

            await expect(runSqlSchemaSetups({ root, request })).rejects.toThrow(MISSING_SCHEMA);
            expect(await db.tablesIn("public")).toEqual([]);
        });

        it("stops before creating any table when the session isn't in the schema", async () => {
            const db = await start();
            await db.exec(`create schema ${SCHEMA}`);
            const root = createRoot();
            // The connection doesn't send the schema: its tables would land in `public`.
            createPgStorage({ knex: db.connect(), schema: PgSchema.parse(SCHEMA) }).register(root);

            await expect(runSqlSchemaSetups({ root, request })).rejects.toThrow(WRONG_SCHEMA);
            expect(await db.tablesIn("public")).toEqual([]);
            expect(await db.tablesIn(SCHEMA)).toEqual([]);
        });

        it("checks the setup's own connection (`setupKnex`) too", async () => {
            const db = await start();
            const root = createRoot();
            createPgStorage({
                knex: db.connect(),
                setupKnex: () => db.connect({ WEBINY_PG_SCHEMA: SCHEMA }),
                schema: PgSchema.parse(SCHEMA)
            }).register(root);

            await expect(runSqlSchemaSetups({ root, request })).rejects.toThrow(MISSING_SCHEMA);
            expect(await db.tablesIn("public")).toEqual([]);
        });

        it("the default storage takes its schema from WEBINY_PG_SCHEMA", async () => {
            const db = await start();
            vi.stubEnv("WEBINY_PG_SCHEMA", SCHEMA);
            const root = createRoot();
            createPgStorage({ knex: db.connect({ WEBINY_PG_SCHEMA: SCHEMA }) }).register(root);

            await expect(runSqlSchemaSetups({ root, request })).rejects.toThrow(MISSING_SCHEMA);
        });

        it("runs as before when no schema is configured", async () => {
            const db = await start();
            const root = createRoot();
            createPgStorage({ knex: db.connect() }).register(root);

            await runSqlSchemaSetups({ root, request });

            expect(await db.tablesIn("public")).toContain("webiny_core_tenants");
        });

        it("leaves the check to a caller that hands its own connection, as the AWS setup does", async () => {
            const db = await start();
            const root = createRoot();
            const knex = db.connect();
            createPgStorage({ knex, schema: PgSchema.parse(SCHEMA) }).register(root);

            await root.resolve(SqlSchemaSetupRunner).run({ request, knex });

            expect(await db.tablesIn("public")).toContain("webiny_core_tenants");
        });
    });

    describe("createPgTenantStorages", () => {
        const entry = (id: string, connection: Record<string, string>) => ({
            id,
            label: `Label ${id}`,
            type: "postgres",
            connection
        });

        it("runs a storage's setup on a connection of its own from its WEBINY_PG_SETUP_* settings, in its schema, and closes it", async () => {
            // The API's database and the setup's: a pooler's transaction and session ports.
            const api = await start();
            const setup = await start();
            await setup.exec(`create schema ${SCHEMA}`);

            const opened: { settings: Record<string, string>; knex: Knex }[] = [];
            const connect = (settings: Record<string, string>) => {
                // Each port's PGlite: the setup's connection goes to the setup's.
                const db = settings.WEBINY_PG_PORT === String(setup.port) ? setup : api;
                const knex = db.connect(settings);
                opened.push({ settings, knex });
                return knex;
            };
            const env = {
                [TENANT_STORAGES_ENV]: JSON.stringify([
                    entry("s1", {
                        WEBINY_PG_HOST: "127.0.0.1",
                        WEBINY_PG_PORT: String(api.port),
                        WEBINY_PG_USER: "app",
                        WEBINY_PG_PASSWORD: "app-password",
                        WEBINY_PG_SCHEMA: SCHEMA,
                        WEBINY_PG_SETUP_PORT: String(setup.port),
                        WEBINY_PG_SETUP_USER: "migrator",
                        WEBINY_PG_SETUP_PASSWORD: "migrator-password"
                    })
                ])
            };

            const [storage] = createPgTenantStorages({ ids: ["s1"], env, connect });
            // Only the API's connection is opened when the API starts.
            expect(opened.map(item => item.settings.WEBINY_PG_USER)).toEqual(["app"]);

            const root = createRoot();
            storage.register(root);
            const apiQueries: string[] = [];
            opened[0].knex.on("query", (query: { sql: string }) => apiQueries.push(query.sql));

            const results = await runSqlSchemaSetups({ root, request });

            expect(results.find(result => result.storage === "s1")?.steps).toContain("core");
            const setupConnection = opened[1];
            expect(setupConnection.settings).toMatchObject({
                WEBINY_PG_HOST: "127.0.0.1",
                WEBINY_PG_PORT: String(setup.port),
                WEBINY_PG_USER: "migrator",
                WEBINY_PG_PASSWORD: "migrator-password",
                WEBINY_PG_SCHEMA: SCHEMA
            });
            // The tables are in the setup database's schema; nothing ran on the API's connection.
            expect(await setup.tablesIn(SCHEMA)).toContain("webiny_core_tenants");
            expect(await setup.tablesIn("public")).toEqual([]);
            expect(apiQueries).toEqual([]);
            // Closed: a closed knex refuses queries.
            await expect(setupConnection.knex.raw("select 1")).rejects.toThrow();
        });

        it("stops a storage's setup before creating any table when its schema doesn't exist", async () => {
            const db = await start();
            const env = {
                [TENANT_STORAGES_ENV]: JSON.stringify([
                    entry("s1", { WEBINY_PG_PORT: String(db.port), WEBINY_PG_SCHEMA: SCHEMA })
                ])
            };
            const [storage] = createPgTenantStorages({ ids: ["s1"], env, connect: db.connect });
            const root = createRoot();
            storage.register(root);

            await expect(runSqlSchemaSetups({ root, request })).rejects.toThrow(MISSING_SCHEMA);
            expect(await db.tablesIn("public")).toEqual([]);
        });

        it("runs a storage without them on its own connection, as before", async () => {
            const db = await start();
            const opened: Record<string, string>[] = [];
            const env = {
                [TENANT_STORAGES_ENV]: JSON.stringify([
                    entry("s1", { WEBINY_PG_PORT: String(db.port) })
                ])
            };
            const [storage] = createPgTenantStorages({
                ids: ["s1"],
                env,
                connect: settings => {
                    opened.push(settings);
                    return db.connect(settings);
                }
            });
            const root = createRoot();
            storage.register(root);

            await runSqlSchemaSetups({ root, request });

            expect(opened).toHaveLength(1);
            expect(await db.tablesIn("public")).toContain("webiny_core_tenants");
        });

        it.each([
            [
                "an invalid schema",
                { WEBINY_PG_SCHEMA: "Not-A-Schema" },
                'Storage "s1" in WEBINY_TENANT_STORAGES: WEBINY_PG_SCHEMA must be a lowercase Postgres schema name'
            ],
            [
                "setup settings next to a connection string",
                {
                    WEBINY_PG_CONNECTION_STRING: "postgres://u:p@h:5432/d",
                    WEBINY_PG_SETUP_PORT: "5432"
                },
                'Storage "s1" in WEBINY_TENANT_STORAGES: WEBINY_PG_SETUP_PORT can\'t be combined with WEBINY_PG_CONNECTION_STRING'
            ]
        ])("stops the API on %s, naming the storage", (_, connection, message) => {
            const env = { [TENANT_STORAGES_ENV]: JSON.stringify([entry("s1", connection)]) };
            expect(() =>
                createPgTenantStorages({
                    ids: ["s1"],
                    env,
                    connect: () => knexLib({ client: "pg", connection: {} })
                })
            ).toThrow(message);
        });
    });
});
