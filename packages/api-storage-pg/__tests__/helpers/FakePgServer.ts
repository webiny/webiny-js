import net from "node:net";

/**
 * Test helpers: just enough of the Postgres wire protocol to stand in for a server or a pooler in
 * front of one, so a test can make a connection fail the way a real one does, with a chosen error
 * code and message. Not used by the API.
 */

export interface FakePgError {
    code: string;
    message: string;
}

const message = (type: string, body: Buffer): Buffer => {
    const header = Buffer.alloc(5);
    header.write(type, 0, "latin1");
    header.writeInt32BE(body.length + 4, 1);
    return Buffer.concat([header, body]);
};

const cstring = (value: string) => Buffer.from(`${value}\0`, "utf8");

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

/** A FATAL ErrorResponse with the given SQLSTATE and message. */
export const pgErrorResponse = (error: FakePgError): Buffer => {
    return message(
        "E",
        Buffer.concat([
            Buffer.from("S"),
            cstring("FATAL"),
            Buffer.from("V"),
            cstring("FATAL"),
            Buffer.from("C"),
            cstring(error.code),
            Buffer.from("M"),
            cstring(error.message),
            Buffer.from([0])
        ])
    );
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

export interface FakePgServerOptions {
    /** How many logins it refuses before it accepts one. */
    refuseFirst?: number;
    /** What it refuses them with. */
    refusal?: FakePgError;
    /** How many queries it fails, closing the connection, before it answers one. */
    crashFirst?: number;
    /** What it fails them with. */
    crash?: FakePgError;
}

/**
 * A server that refuses the first `refuseFirst` logins with `refusal` (as a pooler does at its
 * client limit), then accepts logins with no password; that fails the first `crashFirst` simple
 * queries with `crash` and closes their connection, then answers every simple query with one row
 * (`one` = "1"). Enough for reads through knex's `pg` client (`knex.raw("select 1 as one")`).
 */
export class FakePgServer {
    public port = 0;
    public logins = 0;
    public queries = 0;
    private readonly server = net.createServer(socket => this.handle(socket));
    private readonly sockets = new Set<net.Socket>();
    private readonly refuseFirst: number;
    private readonly refusal: FakePgError | undefined;
    private readonly crashFirst: number;
    private readonly crash: FakePgError | undefined;

    public constructor(options: FakePgServerOptions = {}) {
        this.refuseFirst = options.refuseFirst ?? 0;
        this.refusal = options.refusal;
        this.crashFirst = options.crashFirst ?? 0;
        this.crash = options.crash;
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
        socket.on("error", () => socket.destroy());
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
                    if (this.refusal && this.logins <= this.refuseFirst) {
                        socket.end(pgErrorResponse(this.refusal));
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
                        socket.end(pgErrorResponse(this.crash));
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
