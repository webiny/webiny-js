import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import type { TLSSocket } from "node:tls";
import type { Knex } from "knex";
import { createRegisterExtensionPlugin } from "@webiny/handler";
import { Authorizer } from "@webiny/api-core/features/security/authorization/Authorizer/index.js";
import { Authenticator } from "@webiny/api-core/features/security/authentication/Authenticator/index.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import { ServiceDiscovery } from "@webiny/api-core/features/serviceDiscovery/index.js";
import { HeadlessCmsPgExtension } from "@webiny/api-headless-cms-pg";
import { AcoPgExtension } from "@webiny/api-aco-pg";
import {
    createAwsPgApiHandler,
    createLambdaPgConnection,
    getLambdaPgKnex,
    SQL_SCHEMA_SETUP_EVENT_IDENTIFIER,
    type ISqlSchemaSetupResult
} from "~/index.js";
import { getSchemaSetupPgConnectionOptions } from "~/connection/schemaSetupPgEnv.js";

/**
 * Live tests against a real PlanetScale Postgres branch. Not part of the normal suite: they run only
 * when `WEBINY_TEST_PLANETSCALE` is set (e.g. `1`), with the branch in the variables a project's
 * `<Infra.Core.PlanetScale />` is configured from:
 *
 *   PLANETSCALE_HOST, PLANETSCALE_BRANCH_ID, PLANETSCALE_APP_PASSWORD, PLANETSCALE_MIGRATOR_PASSWORD
 *   and optionally PLANETSCALE_SCHEMA, PLANETSCALE_APP_ROLE, PLANETSCALE_MIGRATOR_ROLE
 *   (defaults `webiny`, `webiny_app`, `webiny_migrator`, set up with `planetscale-roles.sql`).
 *
 * The process env gets the settings `<Infra.Core.PlanetScale />` deploys
 * (`PlanetScaleConfig.toLambdaEnv` and the schema-setup function's `toSchemaSetupEnv`, with the
 * passwords in place of the secrets), and nothing is injected: the handler opens its connections as
 * a deployed function does. The API connects through the branch's PgBouncer (6432) as the app role,
 * the schema setup to the database directly (5432) as the migrator, both over TLS verified against
 * Node.js's own roots.
 *
 * The schema must hold no tables when it starts: point `PLANETSCALE_SCHEMA` at one of its own (e.g.
 * `webiny_live`, with its own role pair), never at an environment's. It drops what it created when it
 * ends. It writes what it observed as `PLANETSCALE_REPORT` lines to the file in
 * `WEBINY_TEST_PLANETSCALE_REPORT`, else to the console, with no password in them.
 *
 * The settings are built here rather than with `PlanetScaleConfig` from `@webiny/planetscale`: this
 * package can't depend on that one, because it would make a cycle in the workspace graph.
 */

type Env = Record<string, string | undefined>;

const PGBOUNCER_PORT = "6432";
const DIRECT_PORT = "5432";

interface LiveSettings {
    host: string;
    branchId: string;
    schema: string;
    appRole: string;
    appPassword: string;
    migratorRole: string;
    migratorPassword: string;
}

const readSettings = (): LiveSettings | undefined => {
    if (!process.env.WEBINY_TEST_PLANETSCALE) {
        return undefined;
    }
    const required = (name: string) => {
        const value = process.env[name];
        if (!value) {
            throw new Error(`WEBINY_TEST_PLANETSCALE is set, but ${name} isn't.`);
        }
        return value;
    };
    return {
        host: required("PLANETSCALE_HOST"),
        branchId: required("PLANETSCALE_BRANCH_ID"),
        appPassword: required("PLANETSCALE_APP_PASSWORD"),
        migratorPassword: required("PLANETSCALE_MIGRATOR_PASSWORD"),
        schema: process.env.PLANETSCALE_SCHEMA || "webiny",
        appRole: process.env.PLANETSCALE_APP_ROLE || "webiny_app",
        migratorRole: process.env.PLANETSCALE_MIGRATOR_ROLE || "webiny_migrator"
    };
};

const settings = readSettings();

/*
 * The API functions' env (`toLambdaEnv`), with the app role's password in place of its secret, and
 * the schema-setup function's additions (`toSchemaSetupEnv`).
 */
const apiEnv = (s: LiveSettings): Env => ({
    WEBINY_PG_HOST: s.host,
    WEBINY_PG_PORT: PGBOUNCER_PORT,
    WEBINY_PG_DATABASE: "postgres",
    WEBINY_PG_USER: `${s.appRole}.${s.branchId}`,
    WEBINY_PG_PASSWORD: s.appPassword,
    WEBINY_PG_SSL: "true",
    WEBINY_PG_SCHEMA: s.schema
});
const schemaSetupEnv = (s: LiveSettings): Env => ({
    WEBINY_PG_SETUP_PORT: DIRECT_PORT,
    WEBINY_PG_SETUP_USER: `${s.migratorRole}.${s.branchId}`,
    WEBINY_PG_SETUP_PASSWORD: s.migratorPassword
});

/* Settings the process may have from elsewhere (the root `.env`), which would change a connection. */
const FOREIGN_PG_ENV = [
    "WEBINY_PG_CONNECTION_STRING",
    "WEBINY_PG_SECRET_ARN",
    "WEBINY_PG_WRITER_HOST",
    "WEBINY_PG_SSL_CA",
    "WEBINY_PG_SSL_KEY",
    "WEBINY_PG_SSL_CERT",
    "WEBINY_PG_SSL_REJECT_UNAUTHORIZED",
    "WEBINY_PG_OPTIONS",
    "WEBINY_PG_SETUP_HOST",
    "WEBINY_PG_SETUP_SECRET_ARN",
    "WEBINY_TENANT_STORAGES"
];

const report = (step: string, value: unknown) => {
    const line = `PLANETSCALE_REPORT ${JSON.stringify({ step, value })}\n`;
    if (process.env.WEBINY_TEST_PLANETSCALE_REPORT) {
        fs.appendFileSync(process.env.WEBINY_TEST_PLANETSCALE_REPORT, line);
    } else {
        console.log(line);
    }
};

/*
 * The Postgres modules `<Infra.Core.PlanetScale />` adds with `<HeadlessCmsPg />` and `<AcoPg />`.
 */
const postgresModules = [
    createRegisterExtensionPlugin(ctx => {
        HeadlessCmsPgExtension.register(ctx.container);
    }),
    createRegisterExtensionPlugin(ctx => {
        AcoPgExtension.register(ctx.container);
    })
];

const DDL = /^\s*(create|alter|drop|comment|grant|revoke)\s/i;

const MANIFESTS = {
    core: { region: "eu-central-1", fileManagerBucket: "core-bucket" },
    api: { graphqlUrl: "https://api.example.com/graphql" }
};

const SETUP_STEPS = ["core", "auditLogs", "websockets", "cms", "aco"];

class FullAccess implements Authorizer.Interface {
    async authorize(): Promise<SecurityPermission[]> {
        return [{ name: "*" }];
    }
}

class SignedIn implements Authenticator.Interface {
    async authenticate() {
        return { id: "planetscale-harness", displayName: "PlanetScale harness", type: "admin" };
    }
}

/** Every request is signed in, with every permission (ACO's folders need an identity). */
const grantFullAccess = createRegisterExtensionPlugin(({ container }) => {
    container.register(
        Authenticator.createImplementation({ implementation: SignedIn, dependencies: [] })
    );
    container.register(
        Authorizer.createImplementation({ implementation: FullAccess, dependencies: [] })
    );
});

/** Every statement `knex` runs from now on. */
const recordStatements = (knex: Knex): string[] => {
    const statements: string[] = [];
    knex.on("query", (query: { sql: string }) => statements.push(query.sql));
    return statements;
};

/** The connection's schema (`current_schema()`), as a sorted list of objects. */
const readCatalog = async (knex: Knex): Promise<string[]> => {
    const result = await knex.raw(`
        SELECT 'table ' || tablename || ' owner=' || tableowner AS item FROM pg_tables
            WHERE schemaname = current_schema()
        UNION ALL
        SELECT 'column ' || table_name || '.' || column_name || ' ' || data_type
            FROM information_schema.columns WHERE table_schema = current_schema()
        UNION ALL
        SELECT 'index ' || indexname || ' ' || indexdef FROM pg_indexes
            WHERE schemaname = current_schema()
        UNION ALL
        SELECT 'function ' || p.proname || ' ' || md5(pg_get_functiondef(p.oid)) FROM pg_proc p
            JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = current_schema()
        UNION ALL
        SELECT 'trigger ' || t.tgname || ' ' || pg_get_triggerdef(t.oid) FROM pg_trigger t
            JOIN pg_class c ON c.oid = t.tgrelid
            JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = current_schema() AND NOT t.tgisinternal
    `);
    return result.rows.map((row: { item: string }) => row.item).sort();
};

const tablesOf = (catalog: string[]) => catalog.filter(item => item.startsWith("table "));

/** Who the connection is, and the TLS session of the socket it talks over. */
const describeConnection = async (knex: Knex) => {
    const who = await knex.raw(`
        SELECT current_user, current_schema(),
            current_setting('search_path') AS search_path,
            current_setting('statement_timeout') AS statement_timeout,
            current_setting('server_version') AS server_version
    `);
    const client = knex.client as {
        acquireConnection(): Promise<{ connection: { stream: TLSSocket } }>;
        releaseConnection(connection: unknown): Promise<void>;
    };
    const connection = await client.acquireConnection();
    try {
        const socket = connection.connection.stream;
        const certificate = socket.getPeerCertificate?.(true);
        let root = certificate;
        while (root?.issuerCertificate && root.issuerCertificate !== root) {
            root = root.issuerCertificate;
        }
        return {
            ...who.rows[0],
            tls: {
                encrypted: socket.encrypted === true,
                authorized: socket.authorized,
                authorizationError: socket.authorizationError ?? null,
                protocol: socket.getProtocol?.(),
                rootCa: root?.subject?.CN
            }
        };
    } finally {
        await client.releaseConnection(connection);
    }
};

/**
 * Drops every table and function in the connection's schema, as its owner: what the schema setup
 * created. Only ever run on a schema that was empty when the suite started.
 */
const dropSchemaObjects = async (knex: Knex) => {
    const tables = await knex.raw(
        "SELECT tablename FROM pg_tables WHERE schemaname = current_schema()"
    );
    for (const { tablename } of tables.rows as Array<{ tablename: string }>) {
        await knex.raw("DROP TABLE IF EXISTS ?? CASCADE", [tablename]);
    }
    const functions = await knex.raw(`
        SELECT p.oid::regprocedure::text AS signature FROM pg_proc p
            JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = current_schema()
    `);
    for (const { signature } of functions.rows as Array<{ signature: string }>) {
        await knex.raw(`DROP FUNCTION IF EXISTS ${signature} CASCADE`);
    }
};

describe.skipIf(!settings)(
    "PlanetScale: the Lambda handler with <Infra.Core.PlanetScale />'s env",
    () => {
        const s = settings as LiveSettings;
        const originalEnv: Env = {};
        /** A connection the test reads the schema with: as the migrator, directly, as the setup does. */
        let inspector: Knex;
        let catalogAfterFirstRun: string[];
        let schemaWasEmpty = false;

        /** Sets a variable for the suite, keeping the value to put back. */
        const setEnv = (name: string, value: string | undefined) => {
            if (!(name in originalEnv)) {
                originalEnv[name] = process.env[name];
            }
            if (value === undefined) {
                delete process.env[name];
            } else {
                process.env[name] = value;
            }
        };

        const runSetup = async () => {
            const handler = createAwsPgApiHandler({ extensions: () => postgresModules });
            const started = Date.now();
            const result = (await handler({
                [SQL_SCHEMA_SETUP_EVENT_IDENTIFIER]: {
                    serviceManifests: Object.entries(MANIFESTS).map(([name, manifest]) => ({
                        name,
                        manifest
                    }))
                }
            })) as ISqlSchemaSetupResult;
            return { result, ms: Date.now() - started };
        };

        beforeAll(async () => {
            for (const name of FOREIGN_PG_ENV) {
                setEnv(name, undefined);
            }
            for (const [name, value] of Object.entries({ ...apiEnv(s), ...schemaSetupEnv(s) })) {
                setEnv(name, value);
            }

            inspector = createLambdaPgConnection(getSchemaSetupPgConnectionOptions());
            const tables = tablesOf(await readCatalog(inspector));
            if (tables.length) {
                throw new Error(
                    `The schema "${s.schema}" holds ${tables.length} tables. The live suite needs an empty schema and drops what it creates: point PLANETSCALE_SCHEMA at one of its own, with a role pair of its own (planetscale-roles.sql).`
                );
            }
            schemaWasEmpty = true;
        }, 60_000);

        afterEach(() => {
            ServiceDiscovery.clear();
        });

        afterAll(async () => {
            try {
                if (inspector && schemaWasEmpty) {
                    await dropSchemaObjects(inspector);
                    report("cleanup", { left: (await readCatalog(inspector)).length });
                }
            } finally {
                await getLambdaPgKnex().destroy();
                await inspector?.destroy();
                for (const [name, value] of Object.entries(originalEnv)) {
                    if (value === undefined) {
                        delete process.env[name];
                    } else {
                        process.env[name] = value;
                    }
                }
            }
        }, 120_000);

        it("connects through PgBouncer as the app role and directly as the migrator, on Postgres 18, with TLS verified against Node.js's roots", async () => {
            const api = createLambdaPgConnection();
            try {
                const connection = await describeConnection(api);
                report("api connection", { port: process.env.WEBINY_PG_PORT, ...connection });
                expect(connection).toMatchObject({
                    current_user: s.appRole,
                    current_schema: s.schema
                });
                expect(connection.server_version).toMatch(/^18\./);
                expect(connection.tls).toMatchObject({ encrypted: true, authorized: true });
            } finally {
                await api.destroy();
            }

            const setup = await describeConnection(inspector);
            report("setup connection", { port: DIRECT_PORT, ...setup });
            expect(setup).toMatchObject({ current_user: s.migratorRole, current_schema: s.schema });
            expect(setup.tls).toMatchObject({ encrypted: true, authorized: true });
        }, 60_000);

        it("runs the schema-setup event as the migrator on the direct connection, leaving the roles' settings alone", async () => {
            const { result, ms } = await runSetup();
            catalogAfterFirstRun = await readCatalog(inspector);
            const tables = tablesOf(catalogAfterFirstRun);
            report("schema setup, first run", { result, ms, tables: tables.length });

            expect(result).toEqual({
                ok: true,
                // No `idle_session_timeout` line: the setup runs as another role than the API's.
                done: [...SETUP_STEPS, "service manifests: core, api"]
            });
            expect(tables.length).toBeGreaterThan(10);
            // Every table belongs to the migrator, in the configured schema.
            expect(tables.filter(item => !item.endsWith(`owner=${s.migratorRole}`))).toEqual([]);

            const roles = await inspector.raw(
                "SELECT rolname, rolconfig FROM pg_roles WHERE rolname IN (?, ?) ORDER BY 1",
                [s.appRole, s.migratorRole]
            );
            report("role settings after setup", roles.rows);
            for (const row of roles.rows as Array<{ rolconfig: string[] | null }>) {
                expect((row.rolconfig ?? []).join(",")).not.toMatch(/idle_session_timeout/);
            }
        }, 600_000);

        it("runs the schema-setup event again and changes nothing", async () => {
            const { result, ms } = await runSetup();
            report("schema setup, second run", { result, ms });
            expect(result.ok).toBe(true);
            expect(await readCatalog(inspector)).toEqual(catalogAfterFirstRun);
        }, 600_000);

        it("serves the CMS and ACO as the app role through PgBouncer, schema-managed, without DDL", async () => {
            // The API's functions don't get the setup's settings.
            for (const name of Object.keys(schemaSetupEnv(s))) {
                setEnv(name, undefined);
            }

            const knex = getLambdaPgKnex();
            const connection = await describeConnection(knex);
            expect(connection.current_user).toBe(s.appRole);
            expect(process.env.WEBINY_PG_PORT).toBe(PGBOUNCER_PORT);

            const statements = recordStatements(knex);
            const failures: unknown[] = [];
            let requestId = 0;
            const send = async (
                path: string,
                query: string,
                variables: Record<string, unknown> = {}
            ) => {
                requestId++;
                const started = Date.now();
                // A handler per request, as a new execution environment builds it, on the
                // environment's one connection (`getLambdaPgKnex`), from the env.
                const handler = createAwsPgApiHandler({
                    extensions: () => [...postgresModules, grantFullAccess]
                });
                const result = await handler({
                    httpMethod: "POST",
                    path,
                    headers: {
                        "content-type": "application/json",
                        "x-tenant": "root",
                        authorization: "Bearer planetscale-harness"
                    },
                    requestContext: { requestId: `planetscale-${requestId}` },
                    body: JSON.stringify({ query, variables }),
                    isBase64Encoded: false
                } as never);
                const body = JSON.parse(String(result.body));
                const name = query.match(/(?:query|mutation)\s+(\w+)/)?.[1];
                report("request", {
                    name,
                    path,
                    status: result.statusCode,
                    ms: Date.now() - started
                });
                if (result.statusCode !== 200 || body.errors) {
                    failures.push({ name, status: result.statusCode, errors: body.errors });
                }
                return body.data;
            };

            const before = await send("/graphql", IS_INSTALLED);
            expect(before.system.isSystemInstalled).toEqual({ data: false, error: null });

            const install = await send("/graphql", INSTALL, { installationInput: [] });
            expect(install.system.installSystem).toEqual({ data: true, error: null });

            const group = await send("/cms/manage", CREATE_GROUP, {
                data: {
                    name: "Notes",
                    slug: "notes",
                    icon: { type: "emoji", name: "note", value: "📝" },
                    description: "Notes"
                }
            });
            expect(group.createContentModelGroup.error).toBeNull();

            const model = await send("/cms/manage", CREATE_MODEL, {
                data: {
                    name: "Note",
                    modelId: "note",
                    singularApiName: "Note",
                    pluralApiName: "Notes",
                    group: "notes",
                    fields: [
                        {
                            id: "title",
                            fieldId: "title",
                            storageId: "text@title",
                            type: "text",
                            label: "Title",
                            renderer: { name: "text-input" }
                        }
                    ],
                    layout: [["title"]],
                    titleFieldId: "title"
                }
            });
            expect(model.createContentModel.error).toBeNull();

            const created = await send("/cms/manage", CREATE_NOTE, {
                data: { values: { title: "On PlanetScale" } }
            });
            expect(created.createNote.error).toBeNull();

            const published = await send("/cms/manage", PUBLISH_NOTE, {
                revision: created.createNote.data.id
            });
            expect(published.publishNote.error).toBeNull();

            const read = await send("/cms/read", LIST_NOTES);
            expect(
                read.listNotes.data.map((note: { values: { title: string } }) => note.values.title)
            ).toEqual(["On PlanetScale"]);
            const preview = await send("/cms/preview", LIST_NOTES);
            expect(preview.listNotes.data).toHaveLength(1);

            const folder = await send("/graphql", CREATE_FOLDER, {
                data: { title: "Folder A", slug: "folder-a", type: "cms:note" }
            });
            expect(folder.aco.createFolder.error).toBeNull();
            const folders = await send("/graphql", LIST_FOLDERS, { where: { type: "cms:note" } });
            expect(folders.aco.listFolders.data.map((item: { slug: string }) => item.slug)).toEqual(
                ["folder-a"]
            );

            const ddl = statements.filter(sql => DDL.test(sql));
            report("api statements", {
                requests: requestId,
                statements: statements.length,
                ddl,
                failures
            });
            expect(failures).toEqual([]);
            expect(ddl).toEqual([]);
            expect(await readCatalog(inspector)).toEqual(catalogAfterFirstRun);
        }, 600_000);

        /*
         * Last: PgBouncer reports a wrong password as `08P01`, the code it also uses for its client
         * limit, which Webiny retries. The retry matches the limit's message, so a wrong password must
         * still fail at once rather than after the 15 s the retry allows.
         */
        it("fails at once on a wrong password through PgBouncer, without retrying", async () => {
            const knex = createLambdaPgConnection({
                env: { ...process.env, WEBINY_PG_PASSWORD: `${s.appPassword}-wrong` }
            });
            try {
                const started = Date.now();
                const error = await knex.raw("SELECT 1").then(
                    () => undefined,
                    (error: { code?: string; message: string }) => error
                );
                const ms = Date.now() - started;
                report("wrong password", { code: error?.code, message: error?.message, ms });
                expect(error?.code).toBe("08P01");
                // PgBouncer answers a SCRAM login with `SASL authentication failed`.
                expect(error?.message).toMatch(/authentication failed/);
                expect(ms).toBeLessThan(5_000);
            } finally {
                await knex.destroy();
            }
        }, 60_000);
    }
);

const IS_INSTALLED = /* GraphQL */ `
    query IsInstalled {
        system {
            isSystemInstalled {
                data
                error {
                    code
                    message
                }
            }
        }
    }
`;

const INSTALL = /* GraphQL */ `
    mutation Install($installationInput: JSON!) {
        system {
            installSystem(installationInput: $installationInput) {
                data
                error {
                    code
                    message
                }
            }
        }
    }
`;

const CREATE_GROUP = /* GraphQL */ `
    mutation CreateGroup($data: CmsContentModelGroupInput!) {
        createContentModelGroup(data: $data) {
            data {
                slug
            }
            error {
                code
                message
                data
            }
        }
    }
`;

const CREATE_MODEL = /* GraphQL */ `
    mutation CreateModel($data: CmsContentModelCreateInput!) {
        createContentModel(data: $data) {
            data {
                modelId
            }
            error {
                code
                message
                data
            }
        }
    }
`;

const CREATE_NOTE = /* GraphQL */ `
    mutation CreateNote($data: NoteInput!) {
        createNote(data: $data) {
            data {
                id
            }
            error {
                code
                message
                data
            }
        }
    }
`;

const PUBLISH_NOTE = /* GraphQL */ `
    mutation PublishNote($revision: ID!) {
        publishNote(revision: $revision) {
            data {
                id
            }
            error {
                code
                message
                data
            }
        }
    }
`;

const LIST_NOTES = /* GraphQL */ `
    query ListNotes {
        listNotes {
            data {
                values {
                    title
                }
            }
            error {
                code
                message
                data
            }
        }
    }
`;

const CREATE_FOLDER = /* GraphQL */ `
    mutation CreateFolder($data: FolderCreateInput!) {
        aco {
            createFolder(data: $data) {
                data {
                    id
                    slug
                }
                error {
                    code
                    message
                    data
                }
            }
        }
    }
`;

const LIST_FOLDERS = /* GraphQL */ `
    query ListFolders($where: FoldersListWhereInput!) {
        aco {
            listFolders(where: $where) {
                data {
                    slug
                }
                error {
                    code
                    message
                    data
                }
            }
        }
    }
`;
