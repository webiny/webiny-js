import { describe, it, expect, beforeEach, afterEach } from "vitest";
import knexLib from "knex";
import type { Knex } from "knex";
import { Container } from "@webiny/di";
import { KnexClient } from "@webiny/api-core-sql";
import { SqlSchemaSetup } from "@webiny/api-core-sql";
import { ConnectionRegistry } from "@webiny/api-websockets/features/ConnectionRegistry/abstractions.js";
import { TableName } from "../src/TableName/abstractions.js";
import { TableName as TableNameImpl } from "../src/TableName/TableName.js";
import { WebsocketsConnectionRegistry } from "../src/WebsocketsConnectionRegistry.js";
import { WebsocketsSchemaSetup } from "../src/WebsocketsSchemaSetup.js";

const makeRegisterParams = (connectionId: string): ConnectionRegistry.RegisterParams => ({
    connectionId,
    tenant: "root",
    identity: { id: "user1" },
    endpoint: "https://example.execute-api.us-east-1.amazonaws.com/dev",
    connectedOn: new Date("2024-01-01T00:00:00.000Z").toISOString()
});

const createKnex = (): Knex => {
    return knexLib({
        client: "better-sqlite3",
        connection: {
            filename: ":memory:"
        },
        useNullAsDefault: true
    });
};

const createRegistry = (knex: Knex, prefix?: string): ConnectionRegistry.Interface => {
    const container = new Container();
    container.registerInstance(KnexClient, { client: knex });
    container.registerInstance(TableName, new TableNameImpl(prefix));
    container.register(WebsocketsConnectionRegistry);

    return container.resolve(ConnectionRegistry);
};

describe("WebsocketsConnectionRegistry (SQL)", () => {
    let knex: Knex;
    let registry: ConnectionRegistry.Interface;

    beforeEach(() => {
        knex = createKnex();
        registry = createRegistry(knex);
    });

    afterEach(async () => {
        await knex.destroy();
    });

    describe("updateLastSeen", () => {
        it("should update lastSeen to the current datetime for an existing connection", async () => {
            await registry.register(makeRegisterParams("conn-1"));

            const before = new Date();
            await registry.updateLastSeen("conn-1");
            const after = new Date();

            /* Verify the row was updated by listing stale connections with a threshold in the past. */
            const staleBeforeUpdate = await registry.listStale(before);
            expect(staleBeforeUpdate.length).toBe(0);

            /* A very old threshold should now find nothing stale. */
            const staleAfterUpdate = await registry.listStale(new Date(after.getTime() + 60_000));
            expect(staleAfterUpdate.length).toBe(1);
            expect(staleAfterUpdate[0].connectionId).toBe("conn-1");
        });

        it("should not throw for a non-existent connectionId", async () => {
            await expect(registry.updateLastSeen("does-not-exist")).resolves.toBeUndefined();
        });

        it("should update lastSeen on a connection that already has a lastSeen value", async () => {
            await registry.register(makeRegisterParams("conn-2"));
            await registry.updateLastSeen("conn-2");

            const firstTime = new Date();

            /* Wait a tiny bit so the second update has a strictly later timestamp. */
            await new Promise(resolve => setTimeout(resolve, 5));
            await registry.updateLastSeen("conn-2");

            /* After second update, it should not appear in stale list for a threshold after firstTime. */
            const stale = await registry.listStale(firstTime);
            expect(stale.find(c => c.connectionId === "conn-2")).toBeUndefined();
        });
    });

    describe("listStale", () => {
        it("should return connections where lastSeen is older than the threshold", async () => {
            /* Connections now get lastSeen set at registration time, so we need a future
               threshold to find them as stale (the orWhereNull branch remains for AWS rows). */
            await registry.register(makeRegisterParams("conn-null-1"));
            await registry.register(makeRegisterParams("conn-null-2"));

            const futureThreshold = new Date(Date.now() + 60_000);
            const stale = await registry.listStale(futureThreshold);
            const ids = stale.map(c => c.connectionId);
            expect(ids).toContain("conn-null-1");
            expect(ids).toContain("conn-null-2");
        });

        it("should return connections where lastSeen is older than the threshold", async () => {
            await registry.register(makeRegisterParams("conn-old"));
            const past = new Date("2020-01-01T00:00:00.000Z");
            await knex("WebsocketsConnections")
                .where("connectionId", "conn-old")
                .update({ lastSeen: past.toISOString() });

            const threshold = new Date("2021-01-01T00:00:00.000Z");
            const stale = await registry.listStale(threshold);
            const ids = stale.map(c => c.connectionId);
            expect(ids).toContain("conn-old");
        });

        it("should NOT return connections where lastSeen is newer than the threshold", async () => {
            await registry.register(makeRegisterParams("conn-fresh"));
            await registry.updateLastSeen("conn-fresh");

            /* Use a threshold well in the past — conn-fresh was just seen, so it is not stale. */
            const stale = await registry.listStale(new Date("2000-01-01T00:00:00.000Z"));
            const ids = stale.map(c => c.connectionId);
            expect(ids).not.toContain("conn-fresh");
        });

        it("should return an empty array when no connections exist", async () => {
            /* Force table creation by calling listAll. */
            await registry.listAll();
            const stale = await registry.listStale(new Date());
            expect(stale).toEqual([]);
        });

        it("should mix old and recent lastSeen correctly", async () => {
            await registry.register(makeRegisterParams("conn-a"));
            await registry.register(makeRegisterParams("conn-b"));
            await registry.register(makeRegisterParams("conn-c"));

            /* conn-a gets an old lastSeen, conn-b gets another old one, conn-c keeps its recent one. */
            await knex("WebsocketsConnections")
                .where("connectionId", "conn-a")
                .update({ lastSeen: new Date("2020-01-01T00:00:00.000Z").toISOString() });
            await knex("WebsocketsConnections")
                .where("connectionId", "conn-b")
                .update({ lastSeen: new Date("2020-01-01T00:00:00.000Z").toISOString() });

            const threshold = new Date("2021-01-01T00:00:00.000Z");
            const stale = await registry.listStale(threshold);
            const ids = stale.map(c => c.connectionId);

            /* conn-a is old → stale, conn-b is old → stale, conn-c is recent → not stale. */
            expect(ids).toContain("conn-a");
            expect(ids).toContain("conn-b");
            expect(ids).not.toContain("conn-c");
        });
    });

    describe("tableNamePrefix", () => {
        it("should create the table with the prefix applied", async () => {
            const prefixedRegistry = createRegistry(knex, "myapp");
            await prefixedRegistry.register(makeRegisterParams("conn-prefixed"));

            const hasUnprefixed = await knex.schema.hasTable("WebsocketsConnections");
            expect(hasUnprefixed).toBe(false);

            const hasPrefixed = await knex.schema.hasTable("myapp_WebsocketsConnections");
            expect(hasPrefixed).toBe(true);

            const rows = await knex("myapp_WebsocketsConnections").select("connectionId");
            expect(rows).toHaveLength(1);
            expect(rows[0].connectionId).toBe("conn-prefixed");
        });

        it("should use unprefixed table name when no prefix is provided", async () => {
            await registry.register(makeRegisterParams("conn-default"));

            const hasTable = await knex.schema.hasTable("WebsocketsConnections");
            expect(hasTable).toBe(true);

            const rows = await knex("WebsocketsConnections").select("connectionId");
            expect(rows).toHaveLength(1);
            expect(rows[0].connectionId).toBe("conn-default");
        });
    });

    describe("owner", () => {
        it("stores the owner and returns it", async () => {
            const params = makeRegisterParams("conn-owned");
            params.owner = "host-a:1:aaaa";
            await registry.register(params);

            const [connection] = await registry.listViaConnections(["conn-owned"]);

            expect(connection.owner).toBe("host-a:1:aaaa");
        });

        it("returns no owner for a connection registered without one", async () => {
            await registry.register(makeRegisterParams("conn-unowned"));

            const [connection] = await registry.listViaConnections(["conn-unowned"]);

            expect(connection.owner).toBeUndefined();
        });

        // A table created before the column existed gets it on first use; its rows have no owner.
        it("adds the column to a table created without it", async () => {
            await knex.schema.createTable("WebsocketsConnections", table => {
                table.text("connectionId").notNullable().primary();
                table.text("identityId").notNullable();
                table.text("identityDisplayName").notNullable();
                table.text("identityType").notNullable();
                table.text("tenant").notNullable();
                table.text("endpoint").notNullable();
                table.datetime("connectedOn").notNullable();
                table.datetime("lastSeen").nullable();
            });
            await knex("WebsocketsConnections").insert({
                connectionId: "conn-old",
                identityId: "user1",
                identityDisplayName: "User One",
                identityType: "admin",
                tenant: "root",
                endpoint: "ws://localhost/ws",
                connectedOn: new Date().toISOString()
            });

            const [connection] = await registry.listViaConnections(["conn-old"]);

            const hasOwner = await knex.schema.hasColumn("WebsocketsConnections", "owner");
            expect(hasOwner).toBe(true);
            expect(connection.owner).toBeUndefined();
        });

        // The registry is built per request; only the first one on a connection checks the table.
        it("checks the table once per connection, not on every call", async () => {
            const schemaQueries: string[] = [];
            knex.on("query", (query: { sql: string }) => {
                if (/sqlite_master|table_info|information_schema/i.test(query.sql)) {
                    schemaQueries.push(query.sql);
                }
            });

            await registry.register(makeRegisterParams("conn-1"));
            const checksOnFirstUse = schemaQueries.length;

            const nextRequest = createRegistry(knex);
            await nextRequest.register(makeRegisterParams("conn-2"));
            await nextRequest.listViaIdentity("user1");
            await nextRequest.updateLastSeen("conn-2");
            await nextRequest.unregister({ connectionId: "conn-1" });

            expect(checksOnFirstUse).toBeGreaterThan(0);
            expect(schemaQueries).toHaveLength(checksOnFirstUse);
        });

        // Schema setup at start creates the table; requests after it don't check it again.
        it("does not check a table that schema setup created", async () => {
            const container = new Container();
            container.registerInstance(KnexClient, { client: knex });
            container.registerInstance(TableName, new TableNameImpl());
            container.register(WebsocketsSchemaSetup);
            const setup = container.resolve(SqlSchemaSetup);
            await setup.setup();

            const schemaQueries: string[] = [];
            knex.on("query", (query: { sql: string }) => {
                if (/sqlite_master|table_info|information_schema/i.test(query.sql)) {
                    schemaQueries.push(query.sql);
                }
            });
            await registry.register(makeRegisterParams("conn-1"));

            expect(schemaQueries).toHaveLength(0);
        });

        // After an upgrade every browser reconnects at once; each first call finds the column missing.
        it("registers connections that arrive together while the column is being added", async () => {
            await knex.schema.createTable("WebsocketsConnections", table => {
                table.text("connectionId").notNullable().primary();
                table.text("identityId").notNullable();
                table.text("identityDisplayName").notNullable();
                table.text("identityType").notNullable();
                table.text("tenant").notNullable();
                table.text("endpoint").notNullable();
                table.datetime("connectedOn").notNullable();
                table.datetime("lastSeen").nullable();
            });
            const other = createRegistry(knex);

            const first = makeRegisterParams("conn-first");
            const second = makeRegisterParams("conn-second");
            await Promise.all([registry.register(first), other.register(second)]);

            const rows = await knex("WebsocketsConnections").select("connectionId");
            expect(rows).toHaveLength(2);
        });
    });

    describe("what is stored about a person", () => {
        const PERSON = { id: "user1", displayName: "User One", type: "admin" };

        const insertAsOlderVersion = async (connectionId: string): Promise<void> => {
            await knex("WebsocketsConnections").insert({
                connectionId,
                identityId: PERSON.id,
                identityDisplayName: PERSON.displayName,
                identityType: PERSON.type,
                tenant: "root",
                endpoint: "ws://localhost/ws",
                connectedOn: new Date().toISOString()
            });
        };

        const createTableOfOlderVersion = async (): Promise<void> => {
            await knex.schema.createTable("WebsocketsConnections", table => {
                table.text("connectionId").notNullable().primary();
                table.text("identityId").notNullable();
                table.text("identityDisplayName").notNullable();
                table.text("identityType").notNullable();
                table.text("tenant").notNullable();
                table.text("endpoint").notNullable();
                table.datetime("connectedOn").notNullable();
                table.datetime("lastSeen").nullable();
                table.text("owner").nullable();
            });
        };

        it("is the id only", async () => {
            const params = { ...makeRegisterParams("conn-1"), identity: PERSON };
            const registered = await registry.register(params);

            expect(registered.identity).toEqual({ id: "user1" });
            const [row] = await knex("WebsocketsConnections").select("*");
            expect(Object.keys(row).sort()).toEqual([
                "connectedOn",
                "connectionId",
                "endpoint",
                "identityId",
                "lastSeen",
                "owner",
                "tenant"
            ]);
        });

        it("loses the name and type an older version stored", async () => {
            await createTableOfOlderVersion();
            await insertAsOlderVersion("conn-old");

            await registry.register(makeRegisterParams("conn-new"));

            const rows = await knex("WebsocketsConnections")
                .select("connectionId", "identityId", "identityDisplayName", "identityType")
                .orderBy("connectionId");
            const cleared = { identityId: "user1", identityDisplayName: null, identityType: null };
            expect(rows).toEqual([
                { connectionId: "conn-new", ...cleared },
                { connectionId: "conn-old", ...cleared }
            ]);
            const connections = await registry.listViaIdentity("user1");
            expect(connections.map(({ identity }) => identity)).toEqual([
                { id: "user1" },
                { id: "user1" }
            ]);
        });

        // A process that isn't upgraded yet, or a project that went back to the older version.
        it("doesn't stop an older version from using the upgraded table", async () => {
            await createTableOfOlderVersion();
            await registry.listAll();

            await expect(insertAsOlderVersion("conn-old")).resolves.toBeUndefined();
        });
    });
});
