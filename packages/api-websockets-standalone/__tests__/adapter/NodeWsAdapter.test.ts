import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { afterEach } from "vitest";
import { vi } from "vitest";
import { createServer } from "node:http";
import type { Server as HttpServer } from "node:http";
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocket } from "ws";
import { NodeWsAdapterImpl } from "~/adapter/NodeWsAdapter.js";

/* Helper: create an HTTP server, start it on a random port, return address. */
function listenOnRandomPort(server: HttpServer): Promise<number> {
    return new Promise((resolve, reject) => {
        server.listen(0, "127.0.0.1", () => {
            const address = server.address();
            if (!address || typeof address === "string") {
                reject(new Error("Unexpected server address"));
                return;
            }
            resolve(address.port);
        });
    });
}

/* Helper: create a WS client and wait for it to be open. */
function connectClient(port: number): Promise<WebSocket> {
    return new Promise((resolve, reject) => {
        const client = new WebSocket(`ws://127.0.0.1:${port}`);
        client.once("open", () => resolve(client));
        client.once("error", reject);
    });
}

describe("NodeWsAdapter", () => {
    let httpServer: HttpServer;
    let adapter: NodeWsAdapterImpl;
    let port: number;
    // What a test does with each socket the adapter opens.
    let onOpen: (socket: WebSocket) => void;

    beforeEach(async () => {
        httpServer = createServer();
        adapter = new NodeWsAdapterImpl();
        onOpen = () => {};
        port = await listenOnRandomPort(httpServer);
        adapter.start(httpServer);

        /* With noServer: true the adapter does not auto-accept upgrades.
           Wire the HTTP upgrade event to handleUpgrade so the adapter can
           accept test connections. */
        httpServer.on("upgrade", (request: IncomingMessage, socket: Duplex, head: Buffer) => {
            adapter.handleUpgrade(request, socket, head, opened => onOpen(opened));
        });
    });

    afterEach(async () => {
        await adapter.stop();
        await new Promise<void>((resolve, reject) => {
            httpServer.close(err => (err ? reject(err) : resolve()));
        });
    });

    it("calls onOpen when a client connects", async () => {
        const connectionPromise = new Promise<void>(resolve => {
            onOpen = () => resolve();
        });

        const client = await connectClient(port);
        await connectionPromise;
        client.close();
    });

    it("should fire onMessage when a client sends data", async () => {
        const messagePromise = new Promise<Buffer>(resolve => {
            onOpen = socket => {
                adapter.onMessage(socket, data => resolve(data));
            };
        });

        const client = await connectClient(port);
        client.send("hello");

        const received = await messagePromise;
        expect(received.toString()).toBe("hello");
        client.close();
    });

    it("should deliver data to client via send()", async () => {
        /* The server will send as soon as the connection is established.
           We need the client message listener attached before the send fires,
           so we connect first, set up the listener, then trigger the send
           by signalling the server via a "ready" message. */
        onOpen = async socket => {
            /* Wait for the client to say it is ready before sending. */
            await new Promise<void>(resolve => {
                adapter.onMessage(socket, () => resolve());
            });
            await adapter.send(socket, "from server");
        };

        const client = await connectClient(port);

        /* Attach the message listener before signalling readiness. */
        const clientReceived = new Promise<string>(resolve => {
            client.once("message", data => resolve(data.toString()));
        });

        /* Signal the server to send. */
        client.send("ready");

        expect(await clientReceived).toBe("from server");
        client.close();
    });

    it("should disconnect the client via close()", async () => {
        /* Register handler before connecting so the close fires after connect. */
        onOpen = socket => {
            adapter.close(socket, 1000, "bye");
        };

        const client = await connectClient(port);
        const code = await new Promise<number>(resolve => {
            client.once("close", closeCode => resolve(closeCode));
        });

        expect(code).toBe(1000);
    });

    it("closes clients with 1012 when it stops", async () => {
        const client = await connectClient(port);
        const closed = new Promise<number>(resolve => {
            client.once("close", closeCode => resolve(closeCode));
        });

        await adapter.stop();

        expect(await closed).toBe(1012);
    });

    // A client that never answers the close, such as a frozen tab, is cut after a second.
    it("cuts a client that does not answer the close", async () => {
        const client = await connectClient(port);
        client.pause();

        const started = Date.now();
        await adapter.stop();
        const took = Date.now() - started;

        expect(took).toBeGreaterThanOrEqual(900);
        expect(took).toBeLessThan(3000);
        client.terminate();
    });
});

describe("NodeWsAdapter pings", () => {
    const PING_INTERVAL = 50;
    let httpServer: HttpServer;
    let adapter: NodeWsAdapterImpl;
    let port: number;
    let onOpen: (socket: WebSocket) => void;

    beforeEach(async () => {
        httpServer = createServer();
        adapter = NodeWsAdapterImpl.withPingInterval(PING_INTERVAL);
        onOpen = () => {};
        port = await listenOnRandomPort(httpServer);
        adapter.start(httpServer);
        httpServer.on("upgrade", (request: IncomingMessage, socket: Duplex, head: Buffer) => {
            adapter.handleUpgrade(request, socket, head, opened => onOpen(opened));
        });
    });

    afterEach(async () => {
        await adapter.stop();
        await new Promise<void>((resolve, reject) => {
            httpServer.close(err => (err ? reject(err) : resolve()));
        });
    });

    // The client library answers ping frames on its own, as browsers do.
    it("pings a client that answers and keeps it open", async () => {
        const client = await connectClient(port);
        let pings = 0;
        client.on("ping", () => {
            pings++;
        });

        // Waits for the third ping, not a fixed time, so a slow runner cannot cut the count short.
        await vi.waitFor(() => expect(pings).toBeGreaterThanOrEqual(3), { timeout: 5000 });

        expect(client.readyState).toBe(WebSocket.OPEN);
        client.close();
    });

    // A paused client reads nothing, so it never answers: like a laptop that went to sleep.
    it("cuts a client that stops answering", async () => {
        const closedOnServer = new Promise<void>(resolve => {
            onOpen = socket => {
                adapter.onClose(socket, () => resolve());
            };
        });
        const client = await connectClient(port);
        client.pause();

        await closedOnServer;

        client.terminate();
    });
});
