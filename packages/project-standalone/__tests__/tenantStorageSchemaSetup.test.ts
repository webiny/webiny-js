import { describe, expect, it } from "vitest";
import { ProjectConfigModel } from "@webiny/project/models/ProjectConfigModel.js";
import { TenantStoragePostgres } from "@webiny/project-extensions-standalone/extensions/index.js";
import { getStandaloneDatabase } from "~/deploy/getStandaloneDbDriver.js";
import { toTenantStoragesEnv } from "~/deploy/tenantStoragesEnv.js";

/**
 * `<Infra.Core.TenantStorage.Postgres>`'s `schema` and `setup`: the storage's tables in a schema of
 * their own, and its schema setup on a connection of its own (another port or user). They reach the
 * API in the storage's `WEBINY_TENANT_STORAGES` entry, under the names the default storage's env
 * uses.
 */

const configWith = (params: Record<string, unknown>) => ({
    execute: async () =>
        ProjectConfigModel.create({
            "Infra/Sqlite": [{ params: { filename: "db.sqlite" } }],
            "Infra/TenantStorage/Postgres": [{ params }]
        } as any)
});

const storage = {
    id: "s1",
    label: "Storage 1",
    host: "pooler.example.com",
    port: 6543,
    user: "app.ref",
    password: "app-password",
    database: "postgres"
};

const entryOf = async (params: Record<string, unknown>) => {
    const database = await getStandaloneDatabase(configWith(params) as any);
    const [entry] = JSON.parse(toTenantStoragesEnv(database.tenantStorages));
    return entry;
};

const paramsSchema = TenantStoragePostgres.def.paramsSchema as {
    safeParse(params: unknown): { success: boolean };
};

describe("<Infra.Core.TenantStorage.Postgres> with a schema and a setup connection", () => {
    it("puts the schema and the setup's connection into the storage's entry", async () => {
        const entry = await entryOf({
            ...storage,
            schema: "webiny_s1",
            setup: { port: 5432, user: "migrator.ref", password: "migrator-password" }
        });

        expect(entry.connection).toEqual({
            WEBINY_PG_HOST: "pooler.example.com",
            WEBINY_PG_PORT: "6543",
            WEBINY_PG_USER: "app.ref",
            WEBINY_PG_PASSWORD: "app-password",
            WEBINY_PG_DATABASE: "postgres",
            WEBINY_PG_SCHEMA: "webiny_s1",
            WEBINY_PG_SETUP_PORT: "5432",
            WEBINY_PG_SETUP_USER: "migrator.ref",
            WEBINY_PG_SETUP_PASSWORD: "migrator-password"
        });
    });

    it("takes a setup host of its own", async () => {
        const entry = await entryOf({ ...storage, setup: { host: "writer.example.com" } });

        expect(entry.connection).toMatchObject({ WEBINY_PG_SETUP_HOST: "writer.example.com" });
        expect(entry.connection.WEBINY_PG_SETUP_PORT).toBeUndefined();
    });

    it("adds nothing without them, as before", async () => {
        const entry = await entryOf(storage);

        expect(Object.keys(entry.connection).filter(name => /SCHEMA|SETUP/.test(name))).toEqual([]);
    });

    it("refuses a setup connection next to a connection string", async () => {
        await expect(
            entryOf({
                ...storage,
                connectionString: "postgres://u:p@h:6543/postgres",
                setup: { port: 5432 }
            })
        ).rejects.toThrow(
            '<Infra.Core.TenantStorage.Postgres id="s1"> can\'t take both `setup` and `connectionString`'
        );
    });

    it("accepts a lowercase schema name and refuses any other", () => {
        expect(paramsSchema.safeParse({ ...storage, schema: "webiny_s1" }).success).toBe(true);
        expect(paramsSchema.safeParse({ ...storage, schema: "Webiny" }).success).toBe(false);
        expect(paramsSchema.safeParse({ ...storage, schema: "a;drop" }).success).toBe(false);
    });
});
