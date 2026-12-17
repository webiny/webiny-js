import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { afterEach } from "vitest";
import net from "node:net";
import knexLib from "knex";
import type { Knex } from "knex";
import { isConnectionError, isPoolerClientLimitError } from "~/connectionRetry/index.js";
import { withPgConnectionRetry } from "~/connectionRetry/index.js";
import type { IPgConnectionRetryEvent } from "~/connectionRetry/index.js";

/* What Supavisor sends a client beyond its client limit (Phase 5 of the Supabase spike). */
const EMAXCONN_MESSAGE = "(EMAXCONN) max client connections reached, limit: 200";

const message = (type: string, body: Buffer): Buffer => {
    const header = Buffer.alloc(5);
    header.write(type, 0, "latin1");
    header.writeInt32BE(body.length + 4, 1);
    return Buffer.concat([header, body]);
};

const cstring = (value: string) => Buffer.from(`${value}\0`, "utf8");

const errorResponse = (code: string, text: string) => {
    return message(
        "E",
        Buffer.concat([
            Buffer.from("S"),
            cstring("FATAL"),
            Buffer.from("V"),
            cstring("FATAL"),
            Buffer.from("C"),
            cstring(code),
            Buffer.from("M"),
            cstring(text),
            Buffer.from([0])
        ])
    );
};

const int32 = (value: number) => {
    const buffer = Buffer.alloc(4);
    buffer.writeInt32BE(value);
    return buffer;
};

const int16 = (value: number) => {
    const buffer = Buffer.alloc(2);
    buffer.writeInt16BE(value);
    return buffer;
};

const readyForQuery = () => message("Z", Buffer.from("I"));

/* One row with one text column `one` = "1", whatever the query. */
const selectOneReply = () => {
    const rowDescription = message(
        "T",
        Buffer.concat([
            int16(1),
            cstring("one"),
            int32(0),
            int16(0),
            int32(25),
            int16(-1),
            int32(-1),
            int16(0)
        ])
    );
    const dataRow = message("D", Buffer.concat([int16(1), int32(1), Buffer.from("1")]));
    return Buffer.concat([
        rowDescription,
        dataRow,
        message("C", cstring("SELECT 1")),
        readyForQuery()
    ]);
};

interface IPoolerError {
    code: string;
    message: string;
}

interface IFakePoolerOptions {
    /** How many logins it refuses before it accepts one. */
    refuseFirst?: number;
    /** What it refuses them with. Default: Supavisor at its client limit. */
    refusal?: IPoolerError;
    /** How many queries it fails, closing the connection, before it answers one. */
    crashFirst?: number;
    /** What it fails them with. */
    crash?: IPoolerError;
}

/*
 * Just enough of the Postgres wire protocol to stand in for a pooler: it refuses the first
 * `refuseFirst` logins (as Supavisor does at its client limit, by default), then accepts logins; it
 * fails the first `crashFirst` queries and closes their connection, then answers every simple query
 * with one row.
 */
class FakePooler {
    public port = 0;
    public logins = 0;
    public queries = 0;
    private readonly server = net.createServer(socket => this.handle(socket));
    private readonly sockets = new Set<net.Socket>();
    private readonly refuseFirst: number;
    private readonly refusal: IPoolerError;
    private readonly crashFirst: number;
    private readonly crash: IPoolerError | undefined;

    public constructor(options: IFakePoolerOptions | number) {
        const settings = typeof options === "number" ? { refuseFirst: options } : options;
        this.refuseFirst = settings.refuseFirst ?? 0;
        this.refusal = settings.refusal ?? { code: "XX000", message: EMAXCONN_MESSAGE };
        this.crashFirst = settings.crashFirst ?? 0;
        this.crash = settings.crash;
    }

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

    private handle(socket: net.Socket): void {
        this.sockets.add(socket);
        socket.on("close", () => this.sockets.delete(socket));
        let buffer = Buffer.alloc(0);
        let started = false;
        socket.on("data", chunk => {
            buffer = Buffer.concat([buffer, chunk]);
            while (true) {
                if (!started) {
                    // The startup message has no type byte.
                    if (buffer.length < 4 || buffer.length < buffer.readInt32BE(0)) {
                        return;
                    }
                    buffer = buffer.subarray(buffer.readInt32BE(0));
                    started = true;
                    this.logins++;
                    if (this.logins <= this.refuseFirst) {
                        socket.end(errorResponse(this.refusal.code, this.refusal.message));
                        return;
                    }
                    socket.write(Buffer.concat([message("R", int32(0)), readyForQuery()]));
                    continue;
                }
                if (buffer.length < 5 || buffer.length < buffer.readInt32BE(1) + 1) {
                    return;
                }
                const type = buffer.toString("latin1", 0, 1);
                buffer = buffer.subarray(buffer.readInt32BE(1) + 1);
                if (type === "Q") {
                    this.queries++;
                    if (this.crash && this.queries <= this.crashFirst) {
                        socket.end(errorResponse(this.crash.code, this.crash.message));
                        return;
                    }
                    socket.write(selectOneReply());
                } else if (type === "X") {
                    socket.end();
                    return;
                }
            }
        });
    }
}

describe("Supavisor's client limit (EMAXCONN)", () => {
    it("counts as a connection error, while other XX000 errors don't", () => {
        const refused = { code: "XX000", message: EMAXCONN_MESSAGE };
        expect(isPoolerClientLimitError(refused)).toBe(true);
        expect(isConnectionError(refused)).toBe(true);

        const otherInternalError = { code: "XX000", message: "could not read block 0" };
        expect(isPoolerClientLimitError(otherInternalError)).toBe(false);
        expect(isConnectionError(otherInternalError)).toBe(false);
    });

    describe("through knex", () => {
        let pooler: FakePooler;
        let knex: Knex | undefined;

        const connect = () => {
            return knexLib({
                client: "pg",
                // Set, so knex doesn't ask the server with `select version()` first.
                version: "17.0",
                connection: {
                    host: "127.0.0.1",
                    port: pooler.port,
                    user: "webiny_app",
                    database: "postgres"
                },
                pool: { min: 0, max: 1 }
            });
        };

        beforeEach(async () => {
            pooler = new FakePooler(2);
            await pooler.start();
        });

        afterEach(async () => {
            await knex?.destroy();
            knex = undefined;
            await pooler.stop();
        });

        it("runs a read again when the pooler refuses the connection at its client limit", async () => {
            const events: IPgConnectionRetryEvent[] = [];
            knex = withPgConnectionRetry(connect(), {
                maxRetryMs: 5_000,
                onEvent: event => events.push(event)
            });

            const result = await knex.raw<{ rows: { one: string }[] }>("select 1 as one");

            expect(result.rows).toEqual([{ one: "1" }]);
            expect(pooler.logins).toBe(3);
            expect(events.map(event => event.type)).toEqual(["retry", "retry"]);
            expect(events.every(event => isPoolerClientLimitError(event.error))).toBe(true);
        });

        it("fails with the pooler's error without the retry", async () => {
            knex = connect();

            await expect(knex.raw("select 1 as one")).rejects.toMatchObject({
                code: "XX000",
                message: expect.stringContaining("(EMAXCONN)")
            });
        });
    });
});

/*
 * What PgBouncer (PlanetScale's pooler, port 6432) sent in the PlanetScale spike (Phase 3), verbatim.
 * All of them FATAL `08P01`, like a wrong password through it, so only the message tells them apart.
 */
const PGBOUNCER = {
    clientLimit: { code: "08P01", message: "no more connections allowed (max_client_conn)" },
    serverLoginFailing: {
        code: "08P01",
        message:
            "server login has been failing, cached error: remaining connection slots are reserved for roles with the SUPERUSER attribute (server_login_retry)"
    },
    serverConnCrashed: { code: "08P01", message: "server conn crashed?" },
    rollbackServerConnCrashed: { code: "08P01", message: "ROLLBACK - server conn crashed?" },
    wrongPassword: { code: "08P01", message: "SASL authentication failed" },
    queryWaitTimeout: { code: "08P01", message: "query_wait_timeout" }
};

/* Postgres itself, with no slot left for a non-superuser, as a direct login gets it. */
const TOO_MANY_CONNECTIONS = {
    code: "53300",
    message: "remaining connection slots are reserved for roles with the SUPERUSER attribute"
};

describe("PgBouncer's errors", () => {
    it("count as connection errors when they mean the database connection was lost or couldn't be opened", () => {
        expect(isConnectionError(PGBOUNCER.clientLimit)).toBe(true);
        expect(isConnectionError(PGBOUNCER.serverLoginFailing)).toBe(true);
        expect(isConnectionError(PGBOUNCER.serverConnCrashed)).toBe(true);
        expect(isConnectionError(PGBOUNCER.rollbackServerConnCrashed)).toBe(true);
    });

    it("tell the client limit apart, as Supavisor's is, so the log names it", () => {
        expect(isPoolerClientLimitError(PGBOUNCER.clientLimit)).toBe(true);
        expect(isPoolerClientLimitError(PGBOUNCER.serverLoginFailing)).toBe(false);
        expect(isPoolerClientLimitError(PGBOUNCER.serverConnCrashed)).toBe(false);
    });

    it("don't count a refused login, the same code as the rest, or one PgBouncer hands on as its cached error", () => {
        expect(isConnectionError(PGBOUNCER.wrongPassword)).toBe(false);
        expect(
            isConnectionError({
                code: "08P01",
                message:
                    'server login has been failing, cached error: password authentication failed for user "webiny_app"'
            })
        ).toBe(false);
        expect(
            isConnectionError({
                code: "08P01",
                message:
                    'server login has been failing, cached error: role "webiny_gone" does not exist'
            })
        ).toBe(false);
    });

    it("don't count a client that already waited out query_wait_timeout, or Postgres's 53300", () => {
        expect(isConnectionError(PGBOUNCER.queryWaitTimeout)).toBe(false);
        expect(isConnectionError(TOO_MANY_CONNECTIONS)).toBe(false);
    });

    describe("through knex", () => {
        let pooler: FakePooler;
        let knex: Knex | undefined;

        const connect = () => {
            return knexLib({
                client: "pg",
                // Set, so knex doesn't ask the server with `select version()` first.
                version: "18.0",
                connection: {
                    host: "127.0.0.1",
                    port: pooler.port,
                    user: "webiny_app.branchid",
                    database: "postgres"
                },
                pool: { min: 0, max: 1 }
            });
        };

        const start = async (options: IFakePoolerOptions) => {
            pooler = new FakePooler(options);
            await pooler.start();
        };

        const withRetry = (events: IPgConnectionRetryEvent[]) => {
            return withPgConnectionRetry(connect(), {
                maxRetryMs: 5_000,
                onEvent: event => events.push(event)
            });
        };

        afterEach(async () => {
            await knex?.destroy();
            knex = undefined;
            await pooler.stop();
        });

        it("runs a read again when PgBouncer refuses the connection at max_client_conn", async () => {
            await start({ refuseFirst: 2, refusal: PGBOUNCER.clientLimit });
            const events: IPgConnectionRetryEvent[] = [];
            knex = withRetry(events);

            const result = await knex.raw<{ rows: { one: string }[] }>("select 1 as one");

            expect(result.rows).toEqual([{ one: "1" }]);
            expect(pooler.logins).toBe(3);
            expect(events.map(event => event.type)).toEqual(["retry", "retry"]);
            expect(events.every(event => isPoolerClientLimitError(event.error))).toBe(true);
        });

        it("runs a read again while PgBouncer's server login has been failing", async () => {
            await start({ refuseFirst: 1, refusal: PGBOUNCER.serverLoginFailing });
            const events: IPgConnectionRetryEvent[] = [];
            knex = withRetry(events);

            const result = await knex.raw<{ rows: { one: string }[] }>("select 1 as one");

            expect(result.rows).toEqual([{ one: "1" }]);
            expect(pooler.logins).toBe(2);
            expect(events.map(event => event.type)).toEqual(["retry"]);
        });

        it("runs a read again on a new connection when PgBouncer's server connection crashed under it", async () => {
            await start({ crashFirst: 1, crash: PGBOUNCER.serverConnCrashed });
            const events: IPgConnectionRetryEvent[] = [];
            knex = withRetry(events);

            const result = await knex.raw<{ rows: { one: string }[] }>("select 1 as one");

            expect(result.rows).toEqual([{ one: "1" }]);
            expect(pooler.queries).toBe(2);
            expect(pooler.logins).toBe(2);
            expect(events.map(event => event.type)).toEqual(["retry"]);
        });

        it("fails at once on a wrong password through PgBouncer, with its 08P01", async () => {
            await start({ refuseFirst: 1, refusal: PGBOUNCER.wrongPassword });
            const events: IPgConnectionRetryEvent[] = [];
            knex = withRetry(events);

            await expect(knex.raw("select 1 as one")).rejects.toMatchObject({
                code: "08P01",
                message: expect.stringContaining("SASL authentication failed")
            });
            expect(pooler.logins).toBe(1);
            expect(events).toEqual([]);
        });

        it("fails at once when Postgres has no connection slot left (53300)", async () => {
            await start({ refuseFirst: 1, refusal: TOO_MANY_CONNECTIONS });
            const events: IPgConnectionRetryEvent[] = [];
            knex = withRetry(events);

            await expect(knex.raw("select 1 as one")).rejects.toMatchObject({ code: "53300" });
            expect(pooler.logins).toBe(1);
            expect(events).toEqual([]);
        });
    });
});
