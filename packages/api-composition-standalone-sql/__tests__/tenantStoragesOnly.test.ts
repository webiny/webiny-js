import { afterEach, describe, expect, it, vi } from "vitest";
import {
    createMultiStorageServer,
    startPglite,
    type CreateMultiStorageServerOptions,
    type MultiStorageServer,
    type StartedPglite
} from "./createMultiStorageServer.js";
import { createStorageProbe } from "./storageProbe.js";
import { admin, installAndLogIn, LOGIN } from "./installAndLogIn.js";
import { rowsByTenant, tablesWithTenant } from "./storageRows.js";

/**
 * A server with tenant storages only, as a project that declares no `<Infra.Core.Sqlite>`,
 * `<Infra.Core.Postgres>` or `<Infra.Core.Pglite>`: `eu`, and `main`, which is marked with `default`.
 */

const MAIN = "main";
const EU = "eu";

describe("api-composition-standalone-sql — tenant storages only", () => {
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

    const startDatabases = async () => {
        const databases = { [MAIN]: await startPglite(), [EU]: await startPglite() };
        toStop.push(...Object.values(databases));
        return databases;
    };

    const start = async (options: Partial<CreateMultiStorageServerOptions> = {}) => {
        const server = await createMultiStorageServer({
            defaultStorage: null,
            extraStorages: [EU, MAIN],
            flagged: MAIN,
            extensions: [createStorageProbe().extension],
            // A main storage's settings: nothing may connect with them.
            env: {
                WEBINY_PG_HOST: "main-storage.invalid",
                WEBINY_PG_SCHEMA: "schema_of_a_main_storage",
                WEBINY_PG_SETUP_HOST: "main-storage.invalid"
            },
            ...options
        });
        toClose.push(server);
        return server;
    };

    it("starts, installs, and serves root, a tenant created with no storage and one on another storage", async () => {
        const server = await start();
        const token = await installAndLogIn(server);

        const create = async (id: string, storage?: string) => {
            const result = await server.graphql(
                `mutation Create($id: String!, $storage: String) {
                    createStorageTenant(id: $id, storage: $storage)
                }`,
                { id, storage },
                { token }
            );
            expect(result.body.errors).toBeUndefined();
        };
        await create("tenant-a");
        await create("tenant-b", EU);

        const scopes = { root: MAIN, "tenant-a": MAIN, "tenant-b": EU };
        for (const [tenant, storage] of Object.entries(scopes)) {
            const scope = await server.graphql("{ probeScope }", {}, { token, tenant });
            expect(scope.body.data.probeScope).toEqual({
                tenant,
                storage,
                dialect: "postgresql"
            });
            const written = await server.graphql(
                `mutation { setProbeValues(key: "probe-${tenant}") }`,
                {},
                { token, tenant }
            );
            expect(written.body.data.setProbeValues).toBe(true);
        }

        // Every tenant's record is on the default storage, and names the storage the tenant is on.
        const records = await server.connections[MAIN]("webiny_core_tenants").select("id", "data");
        const recorded = records.map(row => [row.id, JSON.parse(row.data).settings.storage]);
        expect(Object.fromEntries(recorded)).toEqual(scopes);
        expect(await server.connections[EU]("webiny_core_tenants").select("id")).toEqual([]);

        // Tenant B's rows are on its own storage, but its global key-value data is root's.
        const onEu = await rowsByTenant(server.connections[EU]);
        expect(tablesWithTenant(onEu, "tenant-b")).not.toEqual([]);
        expect(tablesWithTenant(onEu, "root")).toEqual([]);
        expect(tablesWithTenant(onEu, "tenant-a")).toEqual([]);
        const globalKey = { scope: "global", key: "global-probe-tenant-b" };
        const keyValue = "webiny_core_key_value";
        expect(await server.connections[MAIN](keyValue).where(globalKey)).toHaveLength(1);
        expect(await server.connections[EU](keyValue).where(globalKey)).toEqual([]);
    });

    it("finds the installed system again after a restart", async () => {
        const databases = await startDatabases();
        const first = await start({ databases });
        await installAndLogIn(first);
        await toClose.pop()!.close();

        const second = await start({ databases });
        const login = await second.graphql(LOGIN, {
            email: admin.email,
            password: admin.password
        });
        expect(login.body.data.selfHostedAuthLogin.error).toBeNull();
    });

    it("refuses to start when no storage is the default one", async () => {
        await expect(start({ flagged: undefined })).rejects.toThrow(
            "The API has no main storage, and none of its tenant storages is marked with `default`"
        );
    });

    it("refuses to start with a main storage next to a default tenant storage", async () => {
        await expect(start({ defaultStorage: "pglite" })).rejects.toThrow(
            'Only one storage can be the default storage, but 2 are: "default", "main".'
        );
    });
});
