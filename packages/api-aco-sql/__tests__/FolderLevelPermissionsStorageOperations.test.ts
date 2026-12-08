import { describe, it, expect, beforeEach, afterEach } from "vitest";
import knexLib from "knex";
import type { Knex } from "knex";
import { createFixedScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { FolderLevelPermissionsStorageOperations } from "../src/FolderLevelPermissionsStorageOperations.js";

const SCHEMA_QUERY = /sqlite_master|table_info|information_schema/i;

const createKnex = (): Knex => {
    return knexLib({
        client: "better-sqlite3",
        connection: {
            filename: ":memory:"
        },
        useNullAsDefault: true
    });
};

const createStorage = (knex: Knex) => {
    return new FolderLevelPermissionsStorageOperations({
        knex,
        scopeTenant: createFixedScopeTenant("root")
    });
};

const makeFlp = (id: string) => ({
    id,
    type: "cms:model",
    slug: id,
    path: id,
    parentId: "root",
    permissions: []
});

const recordSchemaQueries = (knex: Knex): string[] => {
    const queries: string[] = [];
    knex.on("query", (query: { sql: string }) => {
        if (SCHEMA_QUERY.test(query.sql)) {
            queries.push(query.sql);
        }
    });
    return queries;
};

describe("FolderLevelPermissionsStorageOperations (SQL)", () => {
    let knex: Knex;

    beforeEach(() => {
        knex = createKnex();
    });

    afterEach(async () => {
        await knex.destroy();
    });

    // The storage is built per request; only the first one on a connection checks the table.
    it("checks the table once per connection, not on every call", async () => {
        const schemaQueries = recordSchemaQueries(knex);

        await createStorage(knex).create({ data: makeFlp("flp-1") });
        const checksOnFirstUse = schemaQueries.length;

        const nextRequest = createStorage(knex);
        await nextRequest.create({ data: makeFlp("flp-2") });
        await nextRequest.get({ id: "flp-1" });
        await nextRequest.list({ where: { type: "cms:model" } });

        expect(checksOnFirstUse).toBeGreaterThan(0);
        expect(schemaQueries).toHaveLength(checksOnFirstUse);
    });

    // Schema setup at start creates the table; requests after it don't check it again.
    it("does not check a table that schema setup created", async () => {
        await createStorage(knex).setupSchema();

        const schemaQueries = recordSchemaQueries(knex);
        const storage = createStorage(knex);
        await storage.create({ data: makeFlp("flp-1") });
        const list = await storage.list({ where: { type: "cms:model" } });

        expect(list.map(flp => flp.id)).toEqual(["flp-1"]);
        expect(schemaQueries).toHaveLength(0);
    });
});
