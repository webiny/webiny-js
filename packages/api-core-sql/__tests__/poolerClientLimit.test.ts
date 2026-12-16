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

/*
 * Just enough of the Postgres wire protocol to stand in for a pooler: it refuses the first
 * `refuseFirst` logins as Supavisor does at its client limit, then accepts logins and answers every
 * simple query with one row.
 */
class FakePooler {
    public port = 0;
    public logins = 0;
    private readonly server = net.createServer(socket => this.handle(socket));
    private readonly sockets = new Set<net.Socket>();

    public constructor(private readonly refuseFirst: number) {}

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
                        socket.end(errorResponse("XX000", EMAXCONN_MESSAGE));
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
