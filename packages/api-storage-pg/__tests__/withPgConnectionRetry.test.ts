import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeAll } from "vitest";
import { afterAll } from "vitest";
import { beforeEach } from "vitest";
import net from "node:net";
import knexLib from "knex";
import type { Knex } from "knex";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { type SqlConnectionErrorHandler, SqlConnectionErrorHandlers } from "@webiny/api-core-sql";
import { TableManager } from "@webiny/api-core-sql/TableManager.js";
import { SqliteStorage as AuditLogsStorage } from "@webiny/api-audit-logs-sql/SqliteStorage.js";
import type { IAuditLog } from "@webiny/api-audit-logs/storage/types.js";
import { setPgConnectionErrorHandlers, withPgConnectionRetry } from "~/connectionRetry/index.js";
import type { IPgConnectionRetryEvent } from "~/connectionRetry/index.js";
import { type FakePgError, pgErrorResponse } from "./helpers/FakePgServer.js";

/**
 * Runs against a real Postgres (WEBINY_PG_HOST, _PORT, _USER, _PASSWORD, _DATABASE; the same settings
 * as the pg tests), or, when none answers, an in-memory one (PGlite). The connection goes through a
 * TCP proxy that can cut it at a chosen statement, the way a database failover or a dropped proxy
 * connection does.
 */

const pgSettings: {
    host: string;
    port: number;
    user: string | undefined;
    password: string;
    database: string;
} = {
    host: process.env.WEBINY_PG_HOST || "localhost",
    port: Number(process.env.WEBINY_PG_PORT || 5432),
    user: process.env.WEBINY_PG_USER || process.env.USER,
    password: process.env.WEBINY_PG_PASSWORD || "",
    database: process.env.WEBINY_PG_DATABASE || "webiny_test"
};

const TABLE = "connection_retry_items";

type CutMode =
    /* Close the connection before the statement reaches the server. */
    | "beforeServer"
    /* Let the statement reach the server, then close the connection before its reply arrives. */
    | "afterServer";

/*
 * What a pooler in front of the database sends when it loses its server connection under a client
 * (as a real one does, with its own message): an error only a connection type's handler knows.
 */
const POOLER_LOST: FakePgError = { code: "08P01", message: "acme pooler: server link lost" };

/* A TCP proxy in front of Postgres that cuts the client connection once, at a matching statement. */
class CuttingProxy {
    public port = 0;
    /* Close every new connection right away, like a database that's down. */
    public refuseConnections = false;
    private cut: { statement: RegExp; mode: CutMode; error?: FakePgError } | undefined;
    private readonly server = net.createServer(client => this.handle(client));
    private readonly sockets = new Set<net.Socket>();

    public async start(): Promise<void> {
        await new Promise<void>(resolve => this.server.listen(0, "127.0.0.1", resolve));
        this.port = (this.server.address() as net.AddressInfo).port;
    }

    public async stop(): Promise<void> {
        for (const socket of this.sockets) {
            socket.destroy();
        }
        await new Promise(resolve => this.server.close(resolve));
    }

    /*
     * With `error`, the client gets it (as a pooler's FATAL error) before its connection closes,
     * instead of the connection just closing.
     */
    public cutOnce(statement: RegExp, mode: CutMode, error?: FakePgError): void {
        this.cut = { statement, mode, error };
    }

    private handle(client: net.Socket): void {
        if (this.refuseConnections) {
            client.destroy();
            return;
        }
        const upstream = net.connect(pgSettings.port, pgSettings.host);
        this.sockets.add(client);
        this.sockets.add(upstream);
        let dropReplies = false;
        let replyError: FakePgError | undefined;
        const closeBoth = () => {
            client.destroy();
            upstream.destroy();
        };
        client.on("data", chunk => {
            const cut = this.cut;
            if (cut && cut.statement.test(chunk.toString("latin1"))) {
                this.cut = undefined;
                if (cut.mode === "beforeServer") {
                    if (cut.error) {
                        client.end(pgErrorResponse(cut.error));
                        upstream.destroy();
                        return;
                    }
                    closeBoth();
                    return;
                }
                dropReplies = true;
                replyError = cut.error;
            }
            upstream.write(chunk);
        });
        upstream.on("data", chunk => {
            if (dropReplies) {
                // The server has done the work; the client never hears about it.
                if (replyError) {
                    client.end(pgErrorResponse(replyError));
                } else {
                    client.destroy();
                }
                upstream.end();
                return;
            }
            client.write(chunk);
        });
        client.on("error", closeBoth);
        upstream.on("error", closeBoth);
        client.on("close", () => upstream.end());
        upstream.on("close", () => client.destroy());
    }
}

const isPostgresAvailable = async (): Promise<boolean> => {
    const admin = knexLib({
        client: "pg",
        connection: { ...pgSettings, database: "postgres", connectionTimeoutMillis: 2000 },
        pool: { min: 0, max: 1 }
    });
    try {
        const exists = await admin.raw("SELECT 1 FROM pg_database WHERE datname = ?", [
            pgSettings.database
        ]);
        if (exists.rows.length === 0) {
            await admin.raw(`CREATE DATABASE "${pgSettings.database}"`);
        }
        return true;
    } catch {
        return false;
    } finally {
        await admin.destroy();
    }
};

/*
 * No Postgres answers: an in-memory one, over the wire protocol. It serves a connection at a time,
 * which is what the retry's single connection needs.
 */
const startPglite = async (): Promise<() => Promise<void>> => {
    const db = await PGlite.create();
    const server = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1", maxConnections: 2 });
    await server.start();
    pgSettings.host = "127.0.0.1";
    pgSettings.port = (server as unknown as { port: number }).port;
    pgSettings.user = "postgres";
    pgSettings.password = "postgres";
    pgSettings.database = "postgres";
    return async () => {
        await server.stop();
        await db.close();
    };
};

const stopPglite = (await isPostgresAvailable()) ? undefined : await startPglite();

describe("withPgConnectionRetry", () => {
    const proxy = new CuttingProxy();
    let knex: Knex;
    let events: IPgConnectionRetryEvent[];

    const countRows = async () => {
        const rows = await knex(TABLE).count<{ count: string }[]>({ count: "*" });
        return Number(rows[0].count);
    };

    beforeAll(async () => {
        await proxy.start();
        knex = withPgConnectionRetry(
            knexLib({
                client: "pg",
                connection: { ...pgSettings, host: "127.0.0.1", port: proxy.port },
                // As on Lambda: one connection, opened on demand.
                pool: { min: 0, max: 1 }
            }),
            { maxRetryMs: 2000, onEvent: event => events.push(event) }
        );
        await knex.raw(`DROP TABLE IF EXISTS "${TABLE}"`);
        await knex.raw(`CREATE TABLE "${TABLE}" (id text PRIMARY KEY)`);
    });

    afterAll(async () => {
        proxy.refuseConnections = false;
        // A read first: retried, it replaces a connection a test left dead, which the write would meet.
        await knex?.raw("SELECT 1");
        await knex?.raw(`DROP TABLE IF EXISTS "${TABLE}"`);
        await knex?.destroy();
        await proxy.stop();
        await stopPglite?.();
    });

    beforeEach(async () => {
        proxy.refuseConnections = false;
        setPgConnectionErrorHandlers(knex, {
            storage: "default",
            handlers: SqlConnectionErrorHandlers.none()
        });
        await knex(TABLE).delete();
        events = [];
    });

    /* A connection type's handler that retries the pooler's lost server connection. */
    const poolerHandler: SqlConnectionErrorHandler.Interface = {
        handle: ({ error }) => {
            // knex puts the statement in front of the server's message.
            const text = (error as { message?: string }).message ?? "";
            return text.endsWith(POOLER_LOST.message) ? { action: "retry" } : undefined;
        }
    };

    it("runs a transaction again when its connection is lost before COMMIT", async () => {
        proxy.cutOnce(/insert into/i, "beforeServer");
        let runs = 0;

        await knex.transaction(async trx => {
            runs++;
            await trx(TABLE).insert({ id: "a" });
        });

        expect(runs).toBe(2);
        expect(await countRows()).toBe(1);
    });

    it("returns the result without running again when COMMIT succeeded but its reply was lost", async () => {
        proxy.cutOnce(/COMMIT/, "afterServer");
        let runs = 0;

        const result = await knex.transaction(async trx => {
            runs++;
            await trx(TABLE).insert({ id: "a" });
            return "created";
        });

        expect(result).toBe("created");
        expect(runs).toBe(1);
        expect(await countRows()).toBe(1);
        expect(events.map(event => event.type)).toContain("commitConfirmed");
    });

    it("runs a transaction again when the connection is lost before COMMIT reaches the server", async () => {
        proxy.cutOnce(/COMMIT/, "beforeServer");
        let runs = 0;

        await knex.transaction(async trx => {
            runs++;
            await trx(TABLE).insert({ id: "a" });
        });

        expect(runs).toBe(2);
        expect(await countRows()).toBe(1);
        expect(events.map(event => event.type)).toContain("commitRolledBack");
    });

    it("returns a read-only transaction's result when its COMMIT fails", async () => {
        await knex(TABLE).insert({ id: "a" });
        events = [];
        proxy.cutOnce(/COMMIT/, "afterServer");
        let runs = 0;

        const ids = await knex.transaction(async trx => {
            runs++;
            await trx.raw("SET LOCAL enable_seqscan = off");
            return trx(TABLE).pluck("id");
        });

        expect(ids).toEqual(["a"]);
        expect(runs).toBe(1);
        expect(events.map(event => event.type)).toEqual(["readOnlyCommitIgnored"]);
    });

    it("runs a read outside a transaction again when its connection is lost", async () => {
        await knex(TABLE).insert({ id: "a" });
        proxy.cutOnce(/select \* from/i, "beforeServer");

        const rows = await knex(TABLE).select("*");

        expect(rows).toEqual([{ id: "a" }]);
        expect(events.some(event => event.type === "retry" && event.operation === "query")).toBe(
            true
        );
    });

    it("doesn't retry a write outside a transaction", async () => {
        proxy.cutOnce(/insert into/i, "beforeServer");

        await expect(knex(TABLE).insert({ id: "a" })).rejects.toThrow(/Connection terminated/);
        expect(events).toEqual([]);
    });

    it("doesn't retry errors that aren't about the connection", async () => {
        await knex(TABLE).insert({ id: "a" });
        let runs = 0;

        await expect(
            knex.transaction(async trx => {
                runs++;
                await trx(TABLE).insert({ id: "a" });
            })
        ).rejects.toThrow(/duplicate key/);
        expect(runs).toBe(1);
        expect(events).toEqual([]);
    });

    it("gives up and throws the connection error once maxRetryMs has passed", async () => {
        proxy.refuseConnections = true;
        proxy.cutOnce(/select/i, "beforeServer");
        const started = Date.now();

        try {
            await expect(knex(TABLE).select("*")).rejects.toThrow(
                /ECONNRESET|Connection terminated/
            );
        } finally {
            proxy.refuseConnections = false;
        }

        expect(Date.now() - started).toBeLessThan(3000);
        expect(events.at(-1)?.type).toBe("gaveUp");
    });

    describe("with a connection type's handler that retries a pooler's error", () => {
        beforeEach(() => {
            setPgConnectionErrorHandlers(knex, {
                storage: "default",
                handlers: SqlConnectionErrorHandlers.from([poolerHandler])
            });
        });

        it("checks a COMMIT lost to that error before anything runs again: committed, it returns the result", async () => {
            proxy.cutOnce(/COMMIT/, "afterServer", POOLER_LOST);
            let runs = 0;

            const result = await knex.transaction(async trx => {
                runs++;
                await trx(TABLE).insert({ id: "a" });
                return "created";
            });

            expect(result).toBe("created");
            expect(runs).toBe(1);
            expect(await countRows()).toBe(1);
            // The outcome check is a read, retried itself when it meets the dead connection.
            expect(events.map(event => event.type)).toContain("commitConfirmed");
            expect(events.map(event => event.type)).not.toContain("commitRolledBack");
        });

        it("checks a COMMIT lost to that error before it reached the server: rolled back, it runs again", async () => {
            proxy.cutOnce(/COMMIT/, "beforeServer", POOLER_LOST);
            let runs = 0;

            await knex.transaction(async trx => {
                runs++;
                await trx(TABLE).insert({ id: "a" });
            });

            expect(runs).toBe(2);
            expect(await countRows()).toBe(1);
            expect(events.map(event => event.type)).toContain("commitRolledBack");
            expect(events.map(event => event.type)).not.toContain("commitConfirmed");
        });

        it("runs a transaction again when that error comes before COMMIT", async () => {
            proxy.cutOnce(/insert into/i, "beforeServer", POOLER_LOST);
            let runs = 0;

            await knex.transaction(async trx => {
                runs++;
                await trx(TABLE).insert({ id: "a" });
            });

            expect(runs).toBe(2);
            expect(await countRows()).toBe(1);
        });
    });

    it("without the handler, that error at COMMIT is thrown: only the connection's type retries it", async () => {
        proxy.cutOnce(/COMMIT/, "afterServer", POOLER_LOST);

        await expect(
            knex.transaction(async trx => {
                await trx(TABLE).insert({ id: "a" });
            })
        ).rejects.toMatchObject({
            code: POOLER_LOST.code,
            message: expect.stringContaining(POOLER_LOST.message)
        });
        expect(events).toEqual([]);
    });

    describe("the audit logs storage on such a connection", () => {
        const AUDIT_TABLE = "connection_retry_webiny_audit_logs";
        let storage: AuditLogsStorage;

        const auditLog: IAuditLog = {
            id: "log-1",
            tenant: "root",
            createdBy: { id: "user-1", type: "admin", displayName: "User" },
            createdOn: new Date("2026-12-01T10:00:00.000Z"),
            app: "cms",
            action: "create",
            message: "Entry created",
            entity: "entry",
            entityId: "entry-1",
            tags: [],
            expiresAt: new Date("2027-12-01T10:00:00.000Z"),
            content: "{}"
        };

        const storedMessages = () => knex(AUDIT_TABLE).pluck("message");

        beforeAll(async () => {
            // A read first, as in the outer `afterAll`.
            await knex.raw("SELECT 1");
            await knex.raw(`DROP TABLE IF EXISTS "${AUDIT_TABLE}"`);
            storage = new AuditLogsStorage({
                knex,
                tableManager: new TableManager(knex, "connection_retry"),
                scopeTenant: { getId: () => "root" }
            });
            // Creates the table.
            await storage.list({ tenant: "root", app: "cms", limit: 1 });
        });

        beforeEach(async () => {
            await knex(AUDIT_TABLE).delete();
            events = [];
        });

        afterAll(async () => {
            await knex.raw("SELECT 1");
            await knex.raw(`DROP TABLE IF EXISTS "${AUDIT_TABLE}"`);
        });

        it("saves a new log when its connection is lost during the insert", async () => {
            proxy.cutOnce(/insert into/i, "beforeServer");

            const result = await storage.store({ data: auditLog });

            expect(result).toEqual({ success: true, data: auditLog });
            expect(await storedMessages()).toEqual(["Entry created"]);
            expect(events.map(event => event.type)).toContain("retry");
        });

        it("saves a new log once when it was saved but the reply was lost", async () => {
            proxy.cutOnce(/COMMIT/, "afterServer");

            const result = await storage.store({ data: auditLog });

            expect(result).toEqual({ success: true, data: auditLog });
            expect(await storedMessages()).toEqual(["Entry created"]);
            expect(events.map(event => event.type)).toContain("commitConfirmed");
        });

        it("saves a changed log when its connection is lost while saving it", async () => {
            await storage.store({ data: auditLog });
            proxy.cutOnce(/insert into/i, "beforeServer");

            const changed = { ...auditLog, message: "Entry changed" };
            const result = await storage.store({ data: changed });

            expect(result).toEqual({ success: true, data: changed });
            expect(await storedMessages()).toEqual(["Entry changed"]);
            expect(events.map(event => event.type)).toContain("retry");
        });

        it("fails on the ID of another tenant's log, and leaves that log alone", async () => {
            await storage.store({ data: auditLog });
            const otherTenant = new AuditLogsStorage({
                knex,
                tableManager: new TableManager(knex, "connection_retry"),
                scopeTenant: { getId: () => "other" }
            });

            const result = await otherTenant.store({ data: { ...auditLog, message: "Changed" } });

            expect(result.success).toBe(false);
            expect(await storedMessages()).toEqual(["Entry created"]);
        });
    });
});
