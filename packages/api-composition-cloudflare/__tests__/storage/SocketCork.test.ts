import { once } from "node:events";
import type { EventEmitter } from "node:events";
import { createServer } from "node:net";
import type { AddressInfo } from "node:net";
import type { Server } from "node:net";
import { afterAll } from "vitest";
import { afterEach } from "vitest";
import { beforeAll } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import * as pgCloudflare from "pg-cloudflare";
import { SocketCork } from "~/storage/SocketCork.js";
import type { CloudflareSocket } from "~/storage/SocketCork.js";
import { createWorkers } from "../support/createWorkers.js";
import type { TestWorkers } from "../support/createWorkers.js";
import { FakeCloudflareSockets } from "../support/FakeCloudflareSockets.js";

interface SocketClass {
    new (ssl: boolean): EventEmitter &
        Required<CloudflareSocket> & {
            connect(port: number, host: string): Promise<unknown>;
            destroy(): void;
        };
}

const { CloudflareSocket: Socket } = pgCloudflare as unknown as { CloudflareSocket: SocketClass };

const PARSE = "P".charCodeAt(0);
const BIND = "B".charCodeAt(0);
const SYNC = Buffer.from([0x53, 0, 0, 0, 4]);

const startsWith = (type: number) => (data: Uint8Array) => data[0] === type;

describe("SocketCork", () => {
    let sockets: FakeCloudflareSockets & Disposable;
    let workers: TestWorkers;

    beforeAll(async () => {
        sockets = FakeCloudflareSockets.install();
        workers = await createWorkers({ openSocket: () => new Socket(false) });
    });

    afterAll(async () => {
        await workers.close();
        sockets[Symbol.dispose]();
    });

    const expectGroupedQueries = () => {
        const queries = sockets.writes.filter(startsWith(PARSE));
        expect(queries.length).toBeGreaterThan(0);
        for (const query of queries) {
            expect(Buffer.from(query).subarray(-SYNC.length)).toEqual(SYNC);
        }
        expect(sockets.writes.filter(startsWith(BIND))).toEqual([]);
    };

    it("sends each query of the setup Worker in one write", async () => {
        const response = await workers.callSetup("/database");

        expect(response.status).toBe(200);
        expectGroupedQueries();
    });

    it("sends each query of the API in one write", async () => {
        sockets.writes.length = 0;
        const { response } = await workers.graphql("{ __typename }");

        expect(response.status).toBe(200);
        expectGroupedQueries();
    });

    describe("on one socket", () => {
        let server: Server;
        let socket: InstanceType<SocketClass>;

        const write = (data: string, encoding: BufferEncoding = "utf8") => {
            return new Promise(resolve => socket.write(data, encoding, resolve));
        };
        const getWritten = () => sockets.writes.map(data => Buffer.from(data).toString());

        beforeEach(async () => {
            SocketCork.install();
            server = createServer().listen(0, "127.0.0.1");
            await once(server, "listening");
            const { port } = server.address() as AddressInfo;
            socket = new Socket(false);
            socket.on("error", () => {});
            await socket.connect(port, "127.0.0.1");
            sockets.writes.length = 0;
        });

        afterEach(() => {
            sockets.writeError = null;
            socket.destroy();
            server.close();
        });

        it("writes one by one when it isn't corked", async () => {
            await Promise.all([write("a"), write("b")]);

            expect(getWritten()).toEqual(["a", "b"]);
        });

        it("joins what was written while corked, in order, and tells every writer", async () => {
            socket.cork();
            const written = Promise.all([write("a"), write("YmM=", "base64"), write("")]);
            expect(getWritten()).toEqual([]);
            socket.uncork();

            expect(await written).toEqual([undefined, undefined, undefined]);
            expect(getWritten()).toEqual(["abc"]);

            await write("d");
            expect(getWritten()).toEqual(["abc", "d"]);
        });

        it("tells every writer when the write fails", async () => {
            sockets.writeError = new Error("Network connection lost.");
            socket.cork();
            const written = Promise.all([write("a"), write("b")]);
            socket.uncork();

            expect(await written).toEqual([sockets.writeError, sockets.writeError]);
        });
    });
});
