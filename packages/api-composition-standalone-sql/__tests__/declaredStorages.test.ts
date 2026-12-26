import { afterEach, describe, expect, it, vi } from "vitest";
import { createPgTenantStorages, TENANT_STORAGES_ENV } from "@webiny/api-storage-pg";
import { DECLARED_TENANT_STORAGES_KEY } from "@webiny/api-composition-standalone";
import {
    createMultiStorageServer,
    startPglite,
    type MultiStorageServer,
    type StartedPglite
} from "./createMultiStorageServer.js";
import { createStorageProbe } from "./storageProbe.js";
import { admin, INSTALL, LOGIN } from "./installAndLogIn.js";

/**
 * The storages a project declares with `<Infra.Core.TenantStorage.*>`, as the standalone server
 * gets them: their connections from `WEBINY_TENANT_STORAGES` (`createPgTenantStorages`, what the
 * generated entry calls), and the guard against removing one that tenants may still run on.
 */

const PG = "pg-b";

/** The global key-value rows with this key on a connection, as `scope/key`. */
const keyValueRows = async (knex: MultiStorageServer["connections"][string], key: string) => {
    const isPg = knex.client.dialect === "postgresql";
    const tables = await knex.raw(
        isPg
            ? "SELECT tablename AS name FROM pg_tables WHERE tablename LIKE '%webiny_core_key_value'"
            : "SELECT name FROM sqlite_master WHERE name LIKE '%webiny_core_key_value'"
    );
    const rows = (isPg ? tables.rows : tables) as { name: string }[];
    if (!rows.length) {
        return [];
    }
    const found = await knex(rows[0].name).select("scope", "key").where("key", key);
    return found.map((row: { scope: string; key: string }) => `${row.scope}/${row.key}`);
};

describe("api-composition-standalone-sql — declared storages", () => {
    const toStop: StartedPglite[] = [];
    const toClose: MultiStorageServer[] = [];

    afterEach(async () => {
        for (const server of toClose.splice(0)) {
            await server.close();
        }
        for (const database of toStop.splice(0)) {
            await database.stop();
        }
        vi.restoreAllMocks();
    });

    const database = async () => {
        const started = await startPglite();
        toStop.push(started);
        return started;
    };

    it("runs a tenant on a storage whose connection comes from WEBINY_TENANT_STORAGES", async () => {
        const probe = createStorageProbe();
        const server = await createMultiStorageServer({
            defaultStorage: "sqlite",
            extraStorages: [PG],
            extensions: [probe.extension],
            // What the entry the build generates does, on the env `webiny watch` sets.
            createExtraStorage: (id, pglite) => {
                const env = {
                    [TENANT_STORAGES_ENV]: JSON.stringify([
                        {
                            id,
                            label: "Local Postgres",
                            type: "postgres",
                            connection: {
                                WEBINY_PG_HOST: "127.0.0.1",
                                WEBINY_PG_PORT: String(pglite.port),
                                WEBINY_PG_USER: "postgres",
                                WEBINY_PG_PASSWORD: "postgres",
                                WEBINY_PG_DATABASE: "postgres",
                                WEBINY_PG_POOL_MAX: "1"
                            }
                        }
                    ])
                };
                const [storage] = createPgTenantStorages({ ids: [id], env });
                // PGlite serves one connection at a time: the helper's own one is never opened.
                return storage;
            }
        });
        toClose.push(server);

        // Its schema was set up at start, on its own connection.
        const tables = await server.connections[PG].raw(
            "SELECT tablename FROM pg_tables WHERE schemaname = 'public'"
        );
        expect(tables.rows.length).toBeGreaterThan(0);

        const install = await server.graphql(INSTALL, {
            installationInput: [{ app: "SelfHostedAuth", data: admin }]
        });
        expect(install.body.data.system.installSystem).toEqual({ data: true, error: null });
        const login = await server.graphql(LOGIN, {
            email: admin.email,
            password: admin.password
        });
        const token = login.body.data.selfHostedAuthLogin.data.token;

        const created = await server.graphql(
            `mutation { createStorageTenant(id: "tenant-b", storage: "${PG}") }`,
            {},
            { token }
        );
        expect(created.body.data.createStorageTenant).toBe(true);

        const scope = await server.graphql("{ probeScope }", {}, { token, tenant: "tenant-b" });
        expect(scope.body.data.probeScope).toEqual({
            tenant: "tenant-b",
            storage: PG,
            dialect: "postgresql"
        });

        // The declared storages are recorded in root's global key-value store, on SQLite.
        expect(
            await keyValueRows(server.connections.default, DECLARED_TENANT_STORAGES_KEY)
        ).toEqual([`global/${DECLARED_TENANT_STORAGES_KEY}`]);
        expect(await keyValueRows(server.connections[PG], DECLARED_TENANT_STORAGES_KEY)).toEqual(
            []
        );
    });

    it("refuses to start when a storage that wasn't retired is removed", async () => {
        const databases = { default: await database(), [PG]: await database() };

        const first = await createMultiStorageServer({
            defaultStorage: "pglite",
            extraStorages: [PG],
            databases
        });
        await first.close();

        await expect(
            createMultiStorageServer({
                defaultStorage: "pglite",
                extraStorages: [],
                databases
            })
        ).rejects.toThrow(/storage `pg-b` was removed but not retired/i);

        // Declared again, it starts.
        const again = await createMultiStorageServer({
            defaultStorage: "pglite",
            extraStorages: [PG],
            databases
        });
        toClose.push(again);
    });

    it("starts once a storage that was retired is removed", async () => {
        const databases = { default: await database(), [PG]: await database() };

        const declared = await createMultiStorageServer({
            defaultStorage: "pglite",
            extraStorages: [PG],
            databases
        });
        await declared.close();

        // Retired first: the server starts with it marked so.
        const retired = await createMultiStorageServer({
            defaultStorage: "pglite",
            extraStorages: [PG],
            retired: [PG],
            databases
        });
        await retired.close();

        const removed = await createMultiStorageServer({
            defaultStorage: "pglite",
            extraStorages: [],
            databases
        });
        toClose.push(removed);
        // Nothing is declared any more, so nothing is left to guard.
        expect(
            await keyValueRows(removed.connections.default, DECLARED_TENANT_STORAGES_KEY)
        ).toEqual([`global/${DECLARED_TENANT_STORAGES_KEY}`]);
    });

    it("starts when a declared storage became the default one", async () => {
        const databases = { default: await database(), [PG]: await database() };

        const before = await createMultiStorageServer({
            defaultStorage: "pglite",
            extraStorages: [PG],
            databases
        });
        await before.close();

        // Root's data is moved to it, the record of the declared storages with it.
        const table = "webiny_core_key_value";
        const [record] = await databases.default
            .knex(table)
            .where({ key: DECLARED_TENANT_STORAGES_KEY });
        expect(JSON.stringify(record)).toContain(PG);
        await databases[PG].knex(table).insert(record);

        const after = await createMultiStorageServer({
            defaultStorage: null,
            extraStorages: [PG],
            flagged: PG,
            databases
        });
        toClose.push(after);
        // Recorded as an extra storage no more.
        const [updated] = await after.connections[PG](table).where({
            key: DECLARED_TENANT_STORAGES_KEY
        });
        expect(JSON.stringify(updated)).not.toContain(PG);
    });

    it("records nothing when no storage is ever declared", async () => {
        const server = await createMultiStorageServer({
            defaultStorage: "pglite",
            extraStorages: []
        });
        toClose.push(server);
        expect(
            await keyValueRows(server.connections.default, DECLARED_TENANT_STORAGES_KEY)
        ).toEqual([]);
    });
});
