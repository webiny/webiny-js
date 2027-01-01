import { afterEach, describe, expect, it, vi } from "vitest";
import knexLib, { type Knex } from "knex";
import { Container, type Abstraction } from "@webiny/di";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { ServiceDiscovery } from "@webiny/api-core/features/serviceDiscovery/index.js";
import { ApiCoreStorageOperationsFactory, RequestStorage } from "@webiny/api-core";
import {
    ScopeTenant,
    createFixedScopeTenant
} from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import {
    isPostgresScope,
    KnexClient,
    runSqlSchemaSetups,
    SqlSchemaConfig,
    SqlSchemaSetup,
    SqlSchemaSetupRunner,
    type ISqlSchemaSetupRequest
} from "@webiny/api-core-sql";
import {
    DefaultTenantStorageRetiredError,
    TenantStorageBackend
} from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { TenantStorages } from "@webiny/api-core/features/tenancy/TenantStorages/TenantStorages.js";
import { AuditLogsStorage } from "@webiny/api-audit-logs/abstractions.js";
import { ConnectionRegistry } from "@webiny/api-websockets/features/ConnectionRegistry/abstractions.js";
import { createPgStorage } from "~/index.js";

/**
 * The Postgres storage is generic: SQL core, websockets and audit logs. The CMS and ACO on Postgres
 * are modules the project adds with its extensions; their setup tests live with the handlers that
 * run them (`@webiny/api-composition-aws-pg`).
 */

const startPglite = async () => {
    const db = await PGlite.create();
    const server = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1" });
    await server.start();
    const port = (server as unknown as { port: number }).port;
    const knex = knexLib({
        client: "pg",
        connection: {
            host: "127.0.0.1",
            port,
            user: "postgres",
            password: "postgres",
            database: "postgres"
        },
        pool: { min: 0, max: 1 }
    });

    const stop = async () => {
        await knex.destroy();
        await server.stop();
        await db.close();
    };

    return { knex, port, stop };
};

/* The transport's root, as far as the storages go: it says which one is the default. */
const createRoot = (): Container => {
    const root = new Container();
    root.register(TenantStorages).inSingletonScope();
    return root;
};

/*
 * What a request registers, as far as the storage goes: the backend of an extra storage, else the
 * default storage's `RequestStorage`s. The transport's registration adds the API's features and the
 * project's extensions (the CMS and ACO modules).
 */
const registerStorages: ISqlSchemaSetupRequest = {
    async register(container, options) {
        if (options?.backend) {
            await options.backend.registerScope(container);
            return;
        }
        for (const storage of container.resolveAll(RequestStorage)) {
            await storage.register(container);
        }
    }
};

/** Stands in for the CMS module's step, which `<HeadlessCmsPg />` registers. */
class CmsStepImpl implements SqlSchemaSetup.Interface {
    public readonly name = "cms";
    public async setup(): Promise<void> {}
}

const CmsStep = SqlSchemaSetup.createImplementation({
    implementation: CmsStepImpl,
    dependencies: []
});

const listTables = async (knex: Knex): Promise<string[]> => {
    const result = await knex.raw("SELECT tablename FROM pg_tables WHERE schemaname = 'public'");
    return result.rows.map((row: { tablename: string }) => row.tablename);
};

describe("createPgStorage", () => {
    let pglite: Awaited<ReturnType<typeof startPglite>> | undefined;

    afterEach(async () => {
        ServiceDiscovery.clear();
        await pglite?.stop();
        pglite = undefined;
    });

    it("registers SQL core, websockets and audit logs, with no CMS and no ACO", async () => {
        pglite = await startPglite();
        const root = new Container();

        createPgStorage({ knex: pglite.knex, tableNamePrefix: "p" }).register(root);

        // The root holds the connection and what the modules on the storage read: the table prefix
        // and the schema-managed setting. No storage.
        expect(root.resolve(KnexClient).client).toBe(pglite.knex);
        const schemaConfig = root.resolve(SqlSchemaConfig);
        expect(schemaConfig.tableNamePrefix).toBe("p");
        expect(schemaConfig.isManaged()).toBe(false);
        const storages: Abstraction<unknown>[] = [
            ApiCoreStorageOperationsFactory,
            AuditLogsStorage,
            ConnectionRegistry
        ];
        for (const abstraction of storages) {
            expect(() => root.resolve(abstraction)).toThrow();
        }
        expect(root.resolveAll(SqlSchemaSetup)).toEqual([]);
        expect(root.resolve(SqlSchemaSetupRunner)).toBeTruthy();

        // A tenant scope's container, as `TenantScopes` starts it, gets every storage. Storage takes
        // its tenant from it.
        const request = root.createChildContainer();
        request.registerInstance(ScopeTenant, createFixedScopeTenant("root"));
        for (const storage of request.resolveAll(RequestStorage)) {
            await storage.register(request);
        }
        for (const abstraction of storages) {
            expect(request.resolve(abstraction)).toBeTruthy();
        }
        const steps = request.resolveAll(SqlSchemaSetup).map(step => step.name);
        expect(steps).toEqual(["core", "auditLogs", "websockets"]);
    });

    it("is schema-managed from the start when asked", async () => {
        pglite = await startPglite();
        const managed = new Container();
        createPgStorage({ knex: pglite.knex, schemaManaged: true }).register(managed);
        expect(managed.resolve(SqlSchemaConfig).isManaged()).toBe(true);
    });

    it("runs its setup in one transaction that takes the advisory lock first, then is schema-managed", async () => {
        pglite = await startPglite();
        const root = new Container();
        createPgStorage({ knex: pglite.knex }).register(root);
        expect(root.resolve(SqlSchemaConfig).isManaged()).toBe(false);
        const statements: string[] = [];
        pglite.knex.on("query", (query: { sql: string }) => statements.push(query.sql.trim()));
        const seen: Knex[] = [];

        // With a CMS step, as `<HeadlessCmsPg />` adds one: the storage can't run without it.
        const done = await root.resolve(SqlSchemaSetupRunner).run({
            request: {
                async register(container) {
                    seen.push(container.resolve(KnexClient).client);
                    await registerStorages.register(container);
                    container.register(CmsStep);
                }
            }
        });

        expect(done).toEqual(["core", "auditLogs", "websockets", "cms"]);
        expect(seen[0].isTransaction).toBe(true);
        expect(statements[0]).toMatch(/^BEGIN/i);
        expect(statements[1]).toMatch(/^SELECT pg_advisory_xact_lock\(hashtext\(/);
        expect(statements[statements.length - 1]).toMatch(/^COMMIT/i);
        expect(root.resolve(SqlSchemaConfig).isManaged()).toBe(true);
    });

    it("refuses to set up without the CMS module, naming <HeadlessCmsPg />, and creates nothing", async () => {
        pglite = await startPglite();
        const root = new Container();
        createPgStorage({ knex: pglite.knex }).register(root);

        await expect(
            root.resolve(SqlSchemaSetupRunner).run({ request: registerStorages })
        ).rejects.toThrow(
            "The Postgres storage has no CMS storage. Configure the database in webiny.config.tsx with the database component that brings it, such as <Infra.Core.Postgres />, <Infra.Core.Pglite /> or <Infra.Core.AuroraPostgres />."
        );
        expect(await listTables(pglite.knex)).toEqual([]);

        // And it doesn't go schema-managed on a failed setup.
        expect(root.resolve(SqlSchemaConfig).isManaged()).toBe(false);
    });

    it("as an extra storage, registers only its backend and its setup runner in the root", async () => {
        pglite = await startPglite();
        const root = new Container();
        const setLoader = vi.spyOn(ServiceDiscovery, "setLoader");

        createPgStorage({
            knex: pglite.knex,
            tableNamePrefix: "x_",
            id: "pg-eu",
            label: "Postgres EU",
            retired: true
        }).register(root);

        // Nothing of the storage in the root, where it would replace the default storage's.
        expect(root.resolveAll(KnexClient)).toEqual([]);
        expect(root.resolveAll(SqlSchemaConfig)).toEqual([]);
        expect(root.resolveAll(RequestStorage)).toEqual([]);
        // Service discovery stays on the default storage.
        expect(setLoader).not.toHaveBeenCalled();

        const [backend] = root.resolveAll(TenantStorageBackend);
        expect(backend).toMatchObject({
            id: "pg-eu",
            label: "Postgres EU",
            type: "postgres",
            retired: true
        });
        expect(root.resolveAll(SqlSchemaSetupRunner).map(runner => runner.storage)).toEqual([
            "pg-eu"
        ]);

        // A scope on it gets its connection and settings and its parts.
        const scope = root.createChildContainer();
        scope.registerInstance(ScopeTenant, createFixedScopeTenant("t1"));
        await backend.registerScope(scope);
        expect(scope.resolve(KnexClient).client).toBe(pglite.knex);
        expect(scope.resolve(SqlSchemaConfig).tableNamePrefix).toBe("x_");
        expect(scope.resolve(SqlSchemaConfig).isManaged()).toBe(false);
        expect(scope.resolve(ApiCoreStorageOperationsFactory)).toBeTruthy();
        expect(scope.resolve(AuditLogsStorage)).toBeTruthy();
        // Every tenant's open websocket connections are on the default storage.
        expect(() => scope.resolve(ConnectionRegistry)).toThrow();
        expect(isPostgresScope(scope)).toBe(true);
    });

    it("sets up an extra storage on its own connection, next to the default storage's", async () => {
        pglite = await startPglite();
        const extra = await startPglite();
        try {
            const root = createRoot();
            createPgStorage({ knex: pglite.knex }).register(root);
            createPgStorage({ knex: extra.knex, id: "pg-2", tableNamePrefix: "e" }).register(root);
            const setupConnections: Record<string, Knex[]> = {};

            const results = await runSqlSchemaSetups({
                root,
                request: {
                    async register(container, options) {
                        await registerStorages.register(container, options);
                        const storage = options?.backend?.id ?? "default";
                        (setupConnections[storage] ??= []).push(
                            container.resolve(KnexClient).client
                        );
                        container.register(CmsStep);
                    }
                }
            });

            expect(results).toEqual([
                { storage: "default", steps: ["core", "auditLogs", "websockets", "cms"] },
                { storage: "pg-2", steps: ["core", "auditLogs", "cms"] }
            ]);
            // Each setup ran in a transaction on its own storage's connection.
            expect(setupConnections["pg-2"][0].isTransaction).toBe(true);
            expect(await listTables(extra.knex)).toEqual(
                expect.arrayContaining(["e_webiny_core_tenants", "e_webiny_audit_logs"])
            );
            expect(await listTables(pglite.knex)).toContain("webiny_core_tenants");
            expect(await listTables(pglite.knex)).not.toContain("e_webiny_core_tenants");

            // The extra storage is schema-managed from then on, in every scope on it.
            const [backend] = root.resolveAll(TenantStorageBackend).filter(b => b.id === "pg-2");
            const scope = root.createChildContainer();
            await backend.registerScope(scope);
            expect(scope.resolve(SqlSchemaConfig).isManaged()).toBe(true);
        } finally {
            await extra.stop();
        }
    });

    describe("a tenant storage marked as the default one", () => {
        afterEach(() => vi.unstubAllEnvs());

        it("registers what a main storage does, under its own id", async () => {
            const setLoader = vi.spyOn(ServiceDiscovery, "setLoader");
            pglite = await startPglite();
            const root = new Container();

            const storage = createPgStorage({
                knex: pglite.knex,
                id: "main",
                label: "Postgres main",
                isDefault: true
            });
            storage.register(root);

            expect(storage).toMatchObject({ id: "main", isDefault: true });
            expect(root.resolve(KnexClient).client).toBe(pglite.knex);
            expect(root.resolveAll(RequestStorage)).toHaveLength(1);
            expect(setLoader).toHaveBeenCalledTimes(1);
            expect(root.resolve(TenantStorageBackend)).toMatchObject({
                id: "main",
                label: "Postgres main",
                type: "postgres",
                isDefault: true,
                // Its tenants always had their storage recorded.
                holdsUnrecordedTenants: false
            });
        });

        it("sets itself up first, on its own settings: never the WEBINY_PG_* ones", async () => {
            // Settings of a main storage, none of which works here.
            vi.stubEnv("WEBINY_PG_SCHEMA", "schema_of_a_main_storage");
            vi.stubEnv("WEBINY_PG_SETUP_HOST", "main-storage.invalid");
            vi.stubEnv("WEBINY_PG_SETUP_USER", "main_storage_owner");
            pglite = await startPglite();
            const extra = await startPglite();
            try {
                const root = createRoot();
                // Registered last, set up first.
                createPgStorage({ knex: extra.knex, id: "eu" }).register(root);
                createPgStorage({ knex: pglite.knex, id: "main", isDefault: true }).register(root);

                const results = await runSqlSchemaSetups({
                    root,
                    request: {
                        async register(container, options) {
                            await registerStorages.register(container, options);
                            container.register(CmsStep);
                        }
                    }
                });

                expect(results.map(result => result.storage)).toEqual(["main", "eu"]);
                expect(await listTables(pglite.knex)).toContain("webiny_core_tenants");
                expect(await listTables(extra.knex)).toContain("webiny_core_tenants");
            } finally {
                await extra.stop();
            }
        });

        it("can't be retired", async () => {
            pglite = await startPglite();
            const { knex } = pglite;
            expect(() =>
                createPgStorage({ knex, id: "main", isDefault: true, retired: true })
            ).toThrow(new DefaultTenantStorageRetiredError("main"));
        });
    });

    /*
     * A database behind a transaction-mode pooler: the server takes requests on one connection, as
     * the app's role, and sets the schema up on another (the session port, as the schema's owner).
     */
    describe("the schema setup's own connection", () => {
        /* A request that registers the storage's parts and the CMS step, recording each connection. */
        const recordingRequest = (seen: Knex[]): ISqlSchemaSetupRequest => ({
            async register(container, options) {
                seen.push(container.resolve(KnexClient).client);
                await registerStorages.register(container, options);
                container.register(CmsStep);
            }
        });

        it("runs on the connection `setupKnex` opens, destroys it afterwards, and sends nothing on the storage's", async () => {
            pglite = await startPglite();
            const setup = await startPglite();
            try {
                const destroy = vi.spyOn(setup.knex, "destroy");
                const storageQueries: string[] = [];
                pglite.knex.on("query", (query: { sql: string }) => storageQueries.push(query.sql));
                const root = createRoot();
                createPgStorage({ knex: pglite.knex, setupKnex: () => setup.knex }).register(root);

                const seen: Knex[] = [];
                await runSqlSchemaSetups({ root, request: recordingRequest(seen) });

                expect(storageQueries).toEqual([]);
                expect(destroy).toHaveBeenCalledTimes(1);
                expect(root.resolve(SqlSchemaConfig).isManaged()).toBe(true);
                // Requests keep the storage's connection.
                expect(root.resolve(KnexClient).client).toBe(pglite.knex);
            } finally {
                await setup.stop();
            }
        });

        it("runs on the connection the caller hands it, even with `setupKnex`", async () => {
            pglite = await startPglite();
            const root = createRoot();
            const setupKnex = vi.fn(() => pglite!.knex);
            createPgStorage({ knex: pglite.knex, setupKnex }).register(root);

            const seen: Knex[] = [];
            await root
                .resolve(SqlSchemaSetupRunner)
                .run({ request: recordingRequest(seen), knex: pglite.knex });

            expect(setupKnex).not.toHaveBeenCalled();
            expect(await listTables(pglite.knex)).toContain("webiny_core_tenants");
        });

        it("by default, connects with the WEBINY_PG_SETUP_* settings in place of the storage's", async () => {
            pglite = await startPglite();
            const setup = await startPglite();
            const env = {
                WEBINY_PG_HOST: "127.0.0.1",
                WEBINY_PG_PORT: String(pglite.port),
                WEBINY_PG_USER: "webiny_app",
                WEBINY_PG_PASSWORD: "app",
                WEBINY_PG_DATABASE: "postgres",
                WEBINY_PG_SETUP_PORT: String(setup.port),
                WEBINY_PG_SETUP_USER: "webiny_migrator",
                WEBINY_PG_SETUP_PASSWORD: "migrator",
                // PGlite takes one connection at a time.
                WEBINY_PG_POOL_MAX: "1",
                WEBINY_PG_RETRY_MS: "0"
            };
            for (const [name, value] of Object.entries(env)) {
                vi.stubEnv(name, value);
            }
            try {
                const root = createRoot();
                createPgStorage({ knex: pglite.knex }).register(root);

                const seen: Knex[] = [];
                await runSqlSchemaSetups({ root, request: recordingRequest(seen) });

                // The tables went to the database on the setup's port, and none to the storage's.
                expect(await listTables(setup.knex)).toContain("webiny_core_tenants");
                expect(await listTables(pglite.knex)).toEqual([]);
                expect(seen[0]).not.toBe(pglite.knex);
            } finally {
                vi.unstubAllEnvs();
                await setup.stop();
            }
        });

        it("leaves an extra storage's setup on its own connection, whatever WEBINY_PG_SETUP_* says", async () => {
            pglite = await startPglite();
            vi.stubEnv("WEBINY_PG_SETUP_PORT", "1");
            try {
                const root = createRoot();
                createPgStorage({ knex: pglite.knex, id: "pg-2" }).register(root);

                const seen: Knex[] = [];
                await runSqlSchemaSetups({ root, request: recordingRequest(seen) });

                expect(await listTables(pglite.knex)).toContain("webiny_core_tenants");
            } finally {
                vi.unstubAllEnvs();
            }
        });
    });

    it("tells a Postgres scope from one with no SQL connection", () => {
        expect(isPostgresScope(new Container())).toBe(false);
    });
});
