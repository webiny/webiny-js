import { afterEach, describe, expect, it, vi } from "vitest";
import {
    createMultiStorageServer,
    startPglite,
    type CreateMultiStorageServerOptions,
    type StartedPglite
} from "./createMultiStorageServer.js";
import { createStorageProbe } from "./storageProbe.js";
import { installAndLogIn } from "./installAndLogIn.js";

/**
 * A server started again on the same databases, with a config that makes another storage the default
 * one. It has no deployed state to compare the config with, so it reads the databases at start.
 */

const TENANTS = "webiny_core_tenants";

describe("api-composition-standalone-sql: the default storage at start", () => {
    const databases: StartedPglite[] = [];

    afterEach(async () => {
        for (const database of databases.splice(0)) {
            await database.stop();
        }
        vi.restoreAllMocks();
    });

    const database = async () => {
        const started = await startPglite();
        databases.push(started);
        return started;
    };

    const start = async (
        options: Partial<CreateMultiStorageServerOptions> &
            Pick<CreateMultiStorageServerOptions, "databases">
    ) => {
        return createMultiStorageServer({
            defaultStorage: null,
            extraStorages: [],
            extensions: [createStorageProbe().extension],
            ...options
        });
    };

    const starts = async (options: Parameters<typeof start>[0]) => {
        const server = await start(options);
        await server.close();
    };

    /** Installs the project a config describes, with a tenant on `tenantOn` when it's given. */
    const install = async (options: Parameters<typeof start>[0], tenantOn?: string) => {
        const server = await start(options);
        const token = await installAndLogIn(server);
        if (tenantOn) {
            const created = await server.graphql(
                `mutation { createStorageTenant(id: "tenant-b", storage: "${tenantOn}") }`,
                {},
                { token }
            );
            expect(created.body.data.createStorageTenant).toBe(true);
        }
        await server.close();
    };

    it("refuses `default` moved to another declared storage, naming the one to put it back on", async () => {
        const main = await database();
        const eu = await database();
        const project = { extraStorages: ["main", "eu"], databases: { main, eu } };
        await install({ ...project, flagged: "main" }, "eu");

        await expect(start({ ...project, flagged: "eu" })).rejects.toThrow(
            'The root tenant is on storage "main", but webiny.config makes storage "eu" the default storage. Moving the default storage isn\'t supported yet. In webiny.config, put `default` back on storage "main".'
        );
        // Nothing of root's was written to the other storage, and the old config still starts.
        expect(await eu.knex(TENANTS).select("id")).toEqual([]);
        await starts({ ...project, flagged: "main" });
    });

    it("refuses `default` cleared and a main storage added", async () => {
        const main = await database();
        await install({ extraStorages: ["main"], flagged: "main", databases: { main } });

        await expect(
            start({
                defaultStorage: "pglite",
                extraStorages: ["main"],
                databases: { main, default: await database() }
            })
        ).rejects.toThrow(
            'The root tenant is on storage "main", but webiny.config makes the main storage the default storage. Moving the default storage isn\'t supported yet. In webiny.config, put `default` back on storage "main" and remove the main storage.'
        );
    });

    it("refuses another id for the default storage", async () => {
        const main = await database();
        await install({ extraStorages: ["main"], flagged: "main", databases: { main } });

        await expect(
            start({ extraStorages: ["renamed"], flagged: "renamed", databases: { renamed: main } })
        ).rejects.toThrow(
            'The default storage\'s database was set up as storage "main", but webiny.config now declares it as storage "renamed".'
        );
    });

    it("refuses a main storage's database declared as a `default` tenant storage", async () => {
        const db = await database();
        await install({ defaultStorage: "pglite", databases: { default: db } });
        const asTenantStorage = {
            extraStorages: ["main"],
            flagged: "main",
            databases: { main: db }
        };

        const message =
            'The default storage\'s database was set up as the main storage, but webiny.config now declares it as storage "main".';
        await expect(start(asTenantStorage)).rejects.toThrow(message);

        // A project from before root's storage was recorded had a main storage too.
        const [row] = await db.knex(TENANTS).where({ id: "root" });
        const { settings, ...root } = JSON.parse(row.data);
        expect(settings.storage).toBe("default");
        await db
            .knex(TENANTS)
            .where({ id: "root" })
            .update({ data: JSON.stringify(root) });
        await expect(start(asTenantStorage)).rejects.toThrow(message);
        // Declared as the main storage again, it starts.
        await starts({ defaultStorage: "pglite", databases: { default: db } });
    });

    it("refuses root's database declared as another storage, next to an empty default one", async () => {
        const main = await database();
        const eu = await database();
        await install({
            extraStorages: ["main", "eu"],
            flagged: "main",
            databases: { main, eu }
        });

        // The two storages' connections are mixed up.
        await expect(
            start({
                extraStorages: ["main", "eu"],
                flagged: "main",
                databases: { main: eu, eu: main }
            })
        ).rejects.toThrow(
            'The root tenant is in the database of storage "eu", which was set up as storage "main", and the default storage, storage "main", has no root tenant.'
        );
    });

    it("refuses `default` on a storage that has tenants, once the main storage is removed", async () => {
        const main = await database();
        const eu = await database();
        await install(
            {
                defaultStorage: "pglite",
                extraStorages: ["eu"],
                databases: { default: main, eu }
            },
            "eu"
        );

        await expect(
            start({ extraStorages: ["eu"], flagged: "eu", databases: { eu } })
        ).rejects.toThrow(
            "The default storage, storage \"eu\", holds other tenants' data but no root tenant, so it isn't a new project's database."
        );
    });

    it("starts next to a storage whose database has an old main storage's root", async () => {
        const main = await database();
        const old = await database();
        await install({ defaultStorage: "pglite", databases: { default: old } });
        await install({ defaultStorage: "pglite", databases: { default: main } });

        await starts({
            defaultStorage: "pglite",
            extraStorages: ["eu"],
            databases: { default: main, eu: old }
        });
    });
});
