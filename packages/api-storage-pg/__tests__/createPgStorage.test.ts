import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import knexLib, { type Knex } from "knex";
import { Container } from "@webiny/di";
import { type Abstraction } from "@webiny/di";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { ServiceDiscovery } from "@webiny/api-core/features/serviceDiscovery/index.js";
import { ApiCoreStorageOperationsFactory } from "@webiny/api-core";
import { RequestStorage } from "@webiny/api-core";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { createFixedScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { isPostgresScope } from "@webiny/api-core-sql";
import { KnexClient } from "@webiny/api-core-sql";
import { runSqlSchemaSetups } from "@webiny/api-core-sql";
import { SqlSchemaConfig } from "@webiny/api-core-sql";
import { SqlSchemaSetup } from "@webiny/api-core-sql";
import { SqlSchemaSetupRunner } from "@webiny/api-core-sql";
import { type ISqlSchemaSetupRequest } from "@webiny/api-core-sql";
import { TenantStorageBackend } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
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
    const knex = knexLib({
        client: "pg",
        connection: {
            host: "127.0.0.1",
            port: (server as unknown as { port: number }).port,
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

    return { knex, stop };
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
            "The Postgres storage has no CMS storage: add <HeadlessCmsPg /> (from @webiny/api-headless-cms-pg/project) to webiny.config.tsx."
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
        expect(scope.resolve(ConnectionRegistry)).toBeTruthy();
        expect(isPostgresScope(scope)).toBe(true);
    });

    it("sets up an extra storage on its own connection, next to the default storage's", async () => {
        pglite = await startPglite();
        const extra = await startPglite();
        try {
            const root = new Container();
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
                { storage: "pg-2", steps: ["core", "auditLogs", "websockets", "cms"] }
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

    it("tells a Postgres scope from one with no SQL connection", () => {
        expect(isPostgresScope(new Container())).toBe(false);
    });
});
