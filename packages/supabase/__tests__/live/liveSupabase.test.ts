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
} from "@webiny/api-composition-aws-pg";
import { getSchemaSetupPgConnectionOptions } from "@webiny/api-composition-aws-pg/connection/schemaSetupPgEnv.js";
import { createAwsPgTenantStorages } from "@webiny/api-composition-aws-pg";
// The runtime tests' probe: a mutation that creates a tenant on a storage, and one that writes
// through every part of its storage. Shared by path: it's a test helper, not a package export.
import {
    createGraphql,
    pgRowsMentioning,
    storageProbe
} from "../../../api-composition-aws-pg/__tests__/tenantStorages/pgTenantStorage.js";

/* The Postgres modules `<Infra.Supabase />` adds with `<HeadlessCmsPg />` and `<AcoPg />`. */
const postgresModules = [
    createRegisterExtensionPlugin(ctx => {
        HeadlessCmsPgExtension.register(ctx.container);
    }),
    createRegisterExtensionPlugin(ctx => {
        AcoPgExtension.register(ctx.container);
    })
];

/**
 * Live tests against a real Supabase project. Not part of the normal suite: the first part runs only
 * when `WEBINY_TEST_SUPABASE` holds the two connections' `WEBINY_PG_*` settings as JSON:
 *
 *   { "api": { WEBINY_PG_HOST, _PORT (6543), _USER (webiny_app.<ref>), … },
 *     "setup": { WEBINY_PG_HOST, _PORT (5432), _USER (webiny_migrator.<ref>), … } }
 *
 * It drives the API's Lambda handler the way a deploy does: the schema-setup event on the setup's
 * connection (the session pooler, as the schema's owner), then the schema-managed API on the API's
 * connection (the transaction pooler, as a role that may only read and write rows). The webiny
 * schema must hold no Webiny tables when it starts. It prints what it observed as `SUPABASE_REPORT`
 * lines to the file in `WEBINY_TEST_SUPABASE_REPORT` (else to the console); the wrapper that sets
 * the env masks them.
 */

type Env = Record<string, string | undefined>;
const settings = process.env.WEBINY_TEST_SUPABASE
    ? (JSON.parse(process.env.WEBINY_TEST_SUPABASE) as { api: Env; setup: Env })
    : undefined;

const report = (step: string, value: unknown) => {
    const line = `SUPABASE_REPORT ${JSON.stringify({ step, value })}\n`;
    if (process.env.WEBINY_TEST_SUPABASE_REPORT) {
        fs.appendFileSync(process.env.WEBINY_TEST_SUPABASE_REPORT, line);
    } else {
        console.log(line);
    }
};

const DDL = /^\s*(create|alter|drop|comment|grant|revoke)\s/i;

const MANIFESTS = {
    core: { region: "eu-west-1", fileManagerBucket: "core-bucket" },
    api: { graphqlUrl: "https://api.example.com/graphql" }
};

class FullAccess implements Authorizer.Interface {
    async authorize(): Promise<SecurityPermission[]> {
        return [{ name: "*" }];
    }
}

class SignedIn implements Authenticator.Interface {
    async authenticate() {
        return { id: "supabase-harness", displayName: "Supabase harness", type: "admin" };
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

/** The schema the role's `search_path` puts Webiny in (`webiny`), as a sorted list of objects. */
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

/** Who the connection is, and the TLS session of the socket it talks over. */
const describeConnection = async (knex: Knex) => {
    const who = await knex.raw(`
        SELECT current_user, session_user, current_schema(),
            current_setting('search_path') AS search_path,
            current_setting('statement_timeout') AS statement_timeout,
            current_setting('lock_timeout') AS lock_timeout,
            current_setting('idle_in_transaction_session_timeout') AS idle_in_tx,
            current_setting('application_name') AS application_name,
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
                cipher: socket.getCipher?.()?.name,
                serverName: (socket as unknown as { servername?: string }).servername,
                certificateSubject: certificate?.subject?.CN,
                rootCa: root?.subject?.CN
            }
        };
    } finally {
        await client.releaseConnection(connection);
    }
};

describe.skipIf(!settings)("Supabase: the Lambda handler on Supabase's poolers", () => {
    const api = settings?.api ?? {};
    const setup = settings?.setup ?? {};
    /** The API's connection, as one Lambda execution environment keeps it (pool of 1). */
    let apiKnex: Knex;
    /** A connection the test reads the schema with: the setup's role, its own connection. */
    let inspector: Knex;
    let catalogAfterFirstRun: string[];

    beforeAll(() => {
        apiKnex = createLambdaPgConnection({ env: api });
        inspector = createLambdaPgConnection({ env: setup });
    });

    afterEach(() => {
        ServiceDiscovery.clear();
    });

    afterAll(async () => {
        await apiKnex?.destroy();
        await inspector?.destroy();
    });

    /** The schema-setup event, on a setup connection of its own, as the deploy invokes it. */
    const runSetup = async () => {
        const statements: string[] = [];
        const handler = createAwsPgApiHandler({
            extensions: () => postgresModules,
            knex: apiKnex,
            createSetupKnex: () => {
                const knex = createLambdaPgConnection({ env: setup });
                knex.on("query", (query: { sql: string }) => statements.push(query.sql));
                return knex;
            }
        });
        const started = Date.now();
        const result = (await handler({
            [SQL_SCHEMA_SETUP_EVENT_IDENTIFIER]: {
                serviceManifests: Object.entries(MANIFESTS).map(([name, manifest]) => ({
                    name,
                    manifest
                }))
            }
        })) as ISqlSchemaSetupResult;
        return { result, statements, ms: Date.now() - started };
    };

    it("createLambdaPgConnection connects through the transaction pooler with verified TLS", async () => {
        const connection = await describeConnection(apiKnex);
        report("api connection", { port: api.WEBINY_PG_PORT, ...connection });
        expect(connection.current_user).toBe("webiny_app");
        expect(connection.tls.encrypted).toBe(true);
        expect(connection.tls.authorized).toBe(true);

        const setupConnection = await describeConnection(inspector);
        report("setup connection", { port: setup.WEBINY_PG_PORT, ...setupConnection });
        expect(setupConnection.current_user).toBe("webiny_migrator");
        expect(setupConnection.tls.authorized).toBe(true);
    }, 60_000);

    it("refuses Supabase's certificate when the CA isn't supplied", async () => {
        const knex = createLambdaPgConnection({
            env: {
                ...api,
                WEBINY_PG_SSL_CA: undefined,
                WEBINY_PG_SSL: "true",
                WEBINY_PG_RETRY_MS: "0"
            }
        });
        try {
            const error = await knex.raw("SELECT 1").then(
                () => undefined,
                (error: { code?: string; message: string }) => error
            );
            report("api connection without the CA", {
                code: error?.code,
                message: error?.message
            });
            expect(error?.code).toBe("SELF_SIGNED_CERT_IN_CHAIN");
        } finally {
            await knex.destroy();
        }
    }, 60_000);

    it("runs the schema-setup event as webiny_migrator over the session pooler", async () => {
        expect(await readCatalog(inspector)).toEqual(
            expect.not.arrayContaining([expect.stringMatching(/webiny_cms_entries/)])
        );

        const { result, statements, ms } = await runSetup();
        catalogAfterFirstRun = await readCatalog(inspector);
        const tables = catalogAfterFirstRun.filter(item => item.startsWith("table "));
        report("schema setup, first run", {
            result,
            ms,
            statements: statements.length,
            ddl: statements.filter(sql => DDL.test(sql)).length,
            tables,
            catalogItems: catalogAfterFirstRun.length
        });

        expect(result.ok).toBe(true);
        expect(result.done).toEqual(
            expect.arrayContaining(["core", "auditLogs", "websockets", "cms", "aco"])
        );
        // Every table belongs to the setup's role, in the role's schema.
        expect(tables.filter(item => !item.endsWith("owner=webiny_migrator"))).toEqual([]);
    }, 600_000);

    it("runs the schema-setup event again and changes nothing", async () => {
        const { result, statements, ms } = await runSetup();
        const catalog = await readCatalog(inspector);
        report("schema setup, second run", {
            result,
            ms,
            statements: statements.length,
            ddl: statements.filter(sql => DDL.test(sql)).length
        });
        expect(result.ok).toBe(true);
        expect(catalog).toEqual(catalogAfterFirstRun);
    }, 600_000);

    it("serves the CMS and ACO as webiny_app, schema-managed, without DDL", async () => {
        const statements = recordStatements(apiKnex);
        const failures: unknown[] = [];
        let requestId = 0;
        const send = async (
            path: string,
            query: string,
            variables: Record<string, unknown> = {}
        ) => {
            requestId++;
            const started = Date.now();
            // A handler per request, as a new execution environment builds it; one connection.
            const handler = createAwsPgApiHandler({
                extensions: () => [...postgresModules, grantFullAccess],
                knex: apiKnex
            });
            const result = await handler({
                httpMethod: "POST",
                path,
                headers: {
                    "content-type": "application/json",
                    "x-tenant": "root",
                    authorization: "Bearer supabase-harness"
                },
                requestContext: { requestId: `supabase-${requestId}` },
                body: JSON.stringify({ query, variables }),
                isBase64Encoded: false
            } as never);
            const body = JSON.parse(String(result.body));
            const name = query.match(/(?:query|mutation)\s+(\w+)/)?.[1];
            report("request", { name, path, status: result.statusCode, ms: Date.now() - started });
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
            data: { values: { title: "On Supabase" } }
        });
        expect(created.createNote.error).toBeNull();

        const published = await send("/cms/manage", PUBLISH_NOTE, {
            revision: created.createNote.data.id
        });
        expect(published.publishNote.error).toBeNull();

        const read = await send("/cms/read", LIST_NOTES);
        expect(
            read.listNotes.data.map((note: { values: { title: string } }) => note.values.title)
        ).toEqual(["On Supabase"]);
        const preview = await send("/cms/preview", LIST_NOTES);
        expect(preview.listNotes.data).toHaveLength(1);

        const folder = await send("/graphql", CREATE_FOLDER, {
            data: { title: "Folder A", slug: "folder-a", type: "cms:note" }
        });
        expect(folder.aco.createFolder.error).toBeNull();
        const folders = await send("/graphql", LIST_FOLDERS, { where: { type: "cms:note" } });
        expect(folders.aco.listFolders.data.map((item: { slug: string }) => item.slug)).toEqual([
            "folder-a"
        ]);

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

    it("leaves role settings on webiny_migrator only, never on postgres", async () => {
        const roles = await inspector.raw(
            "SELECT rolname, rolconfig FROM pg_roles WHERE rolname IN ('postgres', 'webiny_app', 'webiny_migrator') ORDER BY 1"
        );
        report("role settings after setup", roles.rows);
        const postgres = roles.rows.find(
            (row: { rolname: string; rolconfig: string[] | null }) => row.rolname === "postgres"
        );
        expect(postgres).toBeDefined();
        // `rolconfig` is NULL for a role with no per-role settings.
        expect((postgres?.rolconfig ?? []).join(",")).not.toMatch(/idle_session_timeout/);
    }, 60_000);
});

/**
 * The same handler with the settings `<Infra.Supabase />` deploys, and nothing injected: it runs
 * only when `WEBINY_TEST_SUPABASE_COMPONENT` is set, and then reads every connection setting from
 * the process env, as a deployed function does. The wrapper sets that env to the package's
 * (`SupabaseConfig.toLambdaEnv` plus the schema-setup function's `toSchemaSetupEnv`), with the CA at
 * its local path instead of `/var/task`.
 */
describe.skipIf(!process.env.WEBINY_TEST_SUPABASE_COMPONENT)(
    "Supabase: the handler with <Infra.Supabase />'s env",
    () => {
        afterEach(() => {
            ServiceDiscovery.clear();
        });

        afterAll(async () => {
            await getLambdaPgKnex().destroy();
        });

        it("runs the schema-setup event on its own connection, as webiny_migrator through the session pooler", async () => {
            const setup = getSchemaSetupPgConnectionOptions();
            report("setup connection settings", {
                host: setup.host,
                port: setup.env.WEBINY_PG_PORT,
                user: setup.env.WEBINY_PG_USER
            });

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
            report("schema setup", { result, ms: Date.now() - started });

            expect(result).toEqual({
                ok: true,
                // No `idle_session_timeout` line: the setup runs as another role than the API's, so it
                // leaves the roles' settings alone.
                done: [
                    "core",
                    "auditLogs",
                    "websockets",
                    "cms",
                    "aco",
                    "service manifests: core, api"
                ]
            });

            const inspector = createLambdaPgConnection(setup);
            try {
                const connection = await describeConnection(inspector);
                report("setup connection", connection);
                expect(connection.current_user).toBe("webiny_migrator");
                expect(connection.tls.authorized).toBe(true);

                const tables = (await readCatalog(inspector)).filter(item =>
                    item.startsWith("table ")
                );
                report("tables", tables);
                expect(tables.length).toBeGreaterThan(0);
                expect(tables.filter(item => !item.endsWith("owner=webiny_migrator"))).toEqual([]);
            } finally {
                await inspector.destroy();
            }
        }, 600_000);

        it("serves a CMS create and read as webiny_app through the transaction pooler", async () => {
            // The API's functions don't get the setup's settings.
            for (const name of Object.keys(process.env)) {
                if (name.startsWith("WEBINY_PG_SETUP_")) {
                    delete process.env[name];
                }
            }

            const knex = getLambdaPgKnex();
            const connection = await describeConnection(knex);
            report("api connection", { port: process.env.WEBINY_PG_PORT, ...connection });
            expect(connection.current_user).toBe("webiny_app");
            expect(process.env.WEBINY_PG_PORT).toBe("6543");
            expect(connection.tls.authorized).toBe(true);

            const statements = recordStatements(knex);
            const failures: unknown[] = [];
            let requestId = 0;
            const send = async (
                path: string,
                query: string,
                variables: Record<string, unknown> = {}
            ) => {
                requestId++;
                // The handler's own connection (`getLambdaPgKnex`), from the env.
                const handler = createAwsPgApiHandler({
                    extensions: () => [...postgresModules, grantFullAccess]
                });
                const result = await handler({
                    httpMethod: "POST",
                    path,
                    headers: {
                        "content-type": "application/json",
                        "x-tenant": "root",
                        authorization: "Bearer supabase-harness"
                    },
                    requestContext: { requestId: `supabase-component-${requestId}` },
                    body: JSON.stringify({ query, variables }),
                    isBase64Encoded: false
                } as never);
                const body = JSON.parse(String(result.body));
                if (result.statusCode !== 200 || body.errors) {
                    failures.push({ path, status: result.statusCode, errors: body.errors });
                }
                return body.data;
            };

            const install = await send("/graphql", INSTALL, { installationInput: [] });
            expect(install.system.installSystem).toEqual({ data: true, error: null });
            await send("/cms/manage", CREATE_GROUP, {
                data: {
                    name: "Notes",
                    slug: "notes",
                    icon: { type: "emoji", name: "note", value: "📝" },
                    description: "Notes"
                }
            });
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
                data: { values: { title: "Through Infra.Supabase" } }
            });
            expect(created.createNote.error).toBeNull();
            const published = await send("/cms/manage", PUBLISH_NOTE, {
                revision: created.createNote.data.id
            });
            expect(published.publishNote.error).toBeNull();
            const read = await send("/cms/read", LIST_NOTES);

            report("cms", {
                requests: requestId,
                statements: statements.length,
                ddl: statements.filter(sql => DDL.test(sql)),
                read: read.listNotes.data.map(
                    (note: { values: { title: string } }) => note.values.title
                ),
                failures
            });
            expect(failures).toEqual([]);
            expect(statements.filter(sql => DDL.test(sql))).toEqual([]);
            expect(
                read.listNotes.data.map((note: { values: { title: string } }) => note.values.title)
            ).toEqual(["Through Infra.Supabase"]);
        }, 600_000);
    }
);

/**
 * A Supabase default storage and a `<Infra.TenantStorage.Supabase>` on the same Supabase project,
 * each in its own schema with its own role pair, with the settings the package deploys and nothing
 * injected: it runs only when `WEBINY_TEST_SUPABASE_TENANT_STORAGE` is set. The process env holds
 * the default's (`toLambdaEnv` plus the schema-setup function's `toSchemaSetupEnv`) and
 * `WEBINY_TENANT_STORAGES` with the storage's entry (`SupabaseTenantStorage.toEntry`), the CA at its
 * local path. Both schemas must hold no Webiny tables when it starts.
 */
describe.skipIf(!process.env.WEBINY_TEST_SUPABASE_TENANT_STORAGE)(
    "Supabase: a tenant storage in its own schema next to the default",
    () => {
        const TENANT = "s1-tenant";

        /* The storage's entry, as the deploy sets it in `WEBINY_TENANT_STORAGES`. */
        const storageEntry = () => {
            const [entry] = JSON.parse(process.env.WEBINY_TENANT_STORAGES || "[]") as Array<{
                id: string;
                connection: Record<string, string>;
            }>;
            return entry;
        };

        /* A connection the way the schema setup opens one, for the default or the storage. */
        const setupConnection = (env: Env) =>
            createLambdaPgConnection(getSchemaSetupPgConnectionOptions(env));

        const handlerWith = (extensions: unknown[]) =>
            createAwsPgApiHandler({
                extensions: () => [...postgresModules, ...extensions] as never,
                tenantStorages: createAwsPgTenantStorages()
            });

        afterEach(() => {
            ServiceDiscovery.clear();
        });

        afterAll(async () => {
            await getLambdaPgKnex().destroy();
            await getLambdaPgKnex({ storage: storageEntry().id }).destroy();
        });

        it("sets both up on one schema-setup event, each in its schema as its own migrator", async () => {
            const entry = storageEntry();
            const handler = createAwsPgApiHandler({
                extensions: () => postgresModules,
                tenantStorages: createAwsPgTenantStorages()
            });
            const started = Date.now();
            const result = (await handler({
                [SQL_SCHEMA_SETUP_EVENT_IDENTIFIER]: {
                    serviceManifests: Object.entries(MANIFESTS).map(([name, manifest]) => ({
                        name,
                        manifest
                    }))
                }
            })) as ISqlSchemaSetupResult;
            report("schema setup", { result, ms: Date.now() - started });

            const steps = ["core", "auditLogs", "websockets", "cms", "aco"];
            expect(result).toEqual({
                ok: true,
                // Neither runs as its API's user: neither changes a role's settings.
                done: [
                    ...steps,
                    "service manifests: core, api",
                    ...steps.map(step => `${entry.id}: ${step}`)
                ]
            });

            for (const [name, env, role, schema] of [
                ["default", process.env, "webiny_migrator", process.env.WEBINY_PG_SCHEMA],
                [
                    entry.id,
                    entry.connection,
                    entry.connection.WEBINY_PG_SETUP_USER?.split(".")[0],
                    entry.connection.WEBINY_PG_SCHEMA
                ]
            ] as Array<[string, Env, string, string]>) {
                const inspector = setupConnection(env);
                try {
                    const connection = await describeConnection(inspector);
                    const tables = (await readCatalog(inspector)).filter(item =>
                        item.startsWith("table ")
                    );
                    report(`${name} setup connection`, { ...connection, tables: tables.length });
                    expect(connection.current_user).toBe(role);
                    expect(connection.current_schema).toBe(schema);
                    expect(connection.tls.authorized).toBe(true);
                    expect(tables.length).toBeGreaterThan(10);
                    expect(tables.filter(item => !item.endsWith(`owner=${role}`))).toEqual([]);
                } finally {
                    await inspector.destroy();
                }
            }
        }, 600_000);

        it("runs a tenant placed on the storage in the storage's schema, and root in the default's", async () => {
            const entry = storageEntry();
            // The API's functions don't get the default's setup settings.
            for (const name of Object.keys(process.env)) {
                if (name.startsWith("WEBINY_PG_SETUP_")) {
                    delete process.env[name];
                }
            }

            const graphql = createGraphql(handlerWith([grantFullAccess, storageProbe]));
            const install = await graphql("root", INSTALL, { installationInput: [] });
            expect(install.system.installSystem).toEqual({ data: true, error: null });

            // Both pools exist from the first request on: record what runs on them from here.
            const defaultKnex = getLambdaPgKnex();
            const storageKnex = getLambdaPgKnex({ storage: entry.id });
            const statements = recordStatements(defaultKnex);
            const storageStatements = recordStatements(storageKnex);

            await graphql(
                "root",
                `mutation { createStorageTenant(id: "${TENANT}", storage: "${entry.id}") }`
            );
            const scope = await graphql(TENANT, "{ probeScope }");
            expect(scope.probeScope).toEqual({ tenant: TENANT, storage: entry.id });

            const write = `mutation Write($titles: [String!]!) { writeTenantData(titles: $titles) }`;
            await graphql("root", write, { titles: ["Root in webiny"] });
            const written = await graphql(TENANT, write, { titles: ["Tenant in webiny_s1"] });
            expect(written.writeTenantData).toEqual(["Tenant in webiny_s1"]);

            const apiConnections = {
                default: await describeConnection(defaultKnex),
                [entry.id]: await describeConnection(storageKnex)
            };
            report("api connections", apiConnections);
            expect(apiConnections.default).toMatchObject({
                current_user: "webiny_app",
                current_schema: "webiny"
            });
            expect(apiConnections[entry.id]).toMatchObject({
                current_user: entry.connection.WEBINY_PG_USER.split(".")[0],
                current_schema: entry.connection.WEBINY_PG_SCHEMA
            });

            // Read back as each schema's owner: where each tenant's rows are.
            const inDefault = setupConnection(process.env);
            const inStorage = setupConnection(entry.connection);
            try {
                const entries = "webiny_cms_entries";
                const rows = {
                    rootInDefault: (await pgRowsMentioning(inDefault, entries, "Root in webiny"))
                        .length,
                    rootInStorage: (await pgRowsMentioning(inStorage, entries, "Root in webiny"))
                        .length,
                    tenantInStorage: (
                        await pgRowsMentioning(inStorage, entries, "Tenant in webiny_s1")
                    ).length,
                    tenantInDefault: (
                        await pgRowsMentioning(inDefault, entries, "Tenant in webiny_s1")
                    ).length,
                    tenantRecordInDefault: (
                        await pgRowsMentioning(inDefault, "webiny_core_tenants", TENANT)
                    ).length,
                    tenantRecordInStorage: (
                        await pgRowsMentioning(inStorage, "webiny_core_tenants", TENANT)
                    ).length,
                    tenantRolesInStorage: (
                        await pgRowsMentioning(inStorage, "webiny_core_roles", TENANT)
                    ).length,
                    tenantRolesInDefault: (
                        await pgRowsMentioning(inDefault, "webiny_core_roles", TENANT)
                    ).length
                };
                const ddl = [...statements, ...storageStatements].filter(sql => DDL.test(sql));
                report("rows", { ...rows, ddl });
                expect(rows).toEqual({
                    rootInDefault: 1,
                    rootInStorage: 0,
                    tenantInStorage: 1,
                    tenantInDefault: 0,
                    tenantRecordInDefault: 1,
                    tenantRecordInStorage: 0,
                    tenantRolesInStorage: rows.tenantRolesInStorage,
                    tenantRolesInDefault: 0
                });
                expect(rows.tenantRolesInStorage).toBeGreaterThan(0);
                expect(ddl).toEqual([]);
            } finally {
                await inDefault.destroy();
                await inStorage.destroy();
            }
        }, 600_000);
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
