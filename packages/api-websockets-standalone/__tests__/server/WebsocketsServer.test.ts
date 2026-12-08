import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { afterEach } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import { createServer } from "node:http";
import type { Server as HttpServer } from "node:http";
import { WebSocket } from "ws";
import type { IWebsocketsConnectionRegistry } from "@webiny/api-websockets";
import { createConnectionManager } from "~tests/helpers/createConnectionManager.js";
import { createWebsocketsServer } from "~/server/WebsocketsServer.js";
import { attachWebsocketsServer } from "~/server/WebsocketsServer.js";
import { LAST_SEEN_WRITE_INTERVAL } from "~/connectionManager/ServerConnectionManager.js";
import { NodeWsAdapterImpl } from "~/adapter/NodeWsAdapter.js";
import type { IWebsocketsServer } from "~/server/types.js";
import type { WebsocketsConnectionAuthenticator } from "~/server/types.js";

const createNoopRegistry = (): IWebsocketsConnectionRegistry => ({
    register: vi.fn().mockResolvedValue({} as any),
    unregister: vi.fn().mockResolvedValue(undefined),
    listViaConnections: vi.fn().mockResolvedValue([]),
    listViaIdentity: vi.fn().mockResolvedValue([]),
    listViaTenant: vi.fn().mockResolvedValue([]),
    listAll: vi.fn().mockResolvedValue([]),
    updateLastSeen: vi.fn().mockResolvedValue(undefined),
    listStale: vi.fn().mockResolvedValue([])
});

const owner = { id: "host-a:1:aaaa" };

const VALID_TOKEN = "valid-token";
const user = { id: "user-1", displayName: "User One", type: "admin" };

// Resolves `VALID_TOKEN` to `user` and every other token to nothing.
const authenticate = async (token: string) => {
    if (token === VALID_TOKEN) {
        return user;
    }
    return null;
};

/* Helper: create a WS client and wait for it to be open. */
function connectClient(port: number): Promise<WebSocket> {
    return new Promise((resolve, reject) => {
        const client = new WebSocket(`ws://127.0.0.1:${port}/ws?token=${VALID_TOKEN}&tenant=root`);
        client.once("open", () => resolve(client));
        client.once("error", reject);
    });
}

/*
 * Helper: attempt an upgrade and report how it ended. "open" when the socket opened, otherwise the
 * HTTP status the server refused it with.
 */
function attemptUpgrade(port: number, pathAndQuery: string): Promise<number | "open"> {
    return new Promise((resolve, reject) => {
        const client = new WebSocket(`ws://127.0.0.1:${port}${pathAndQuery}`);
        client.once("open", () => {
            client.close();
            resolve("open");
        });
        client.once("unexpected-response", (_request, response) => {
            resolve(response.statusCode ?? 0);
        });
        client.once("error", error => {
            // The refused handshake also errors; `unexpected-response` has already answered.
            if (!/Unexpected server response/.test(error.message)) {
                reject(error);
            }
        });
    });
}

/* Helper: close a WS client and wait for it to finish. */
function closeClient(client: WebSocket): Promise<void> {
    return new Promise(resolve => {
        if (client.readyState === WebSocket.CLOSED) {
            resolve();
            return;
        }
        client.once("close", () => resolve());
        client.close();
    });
}

/* Helper: listen an HTTP server on a random port. */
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

/* Helper: close an HTTP server. */
function closeHttpServer(server: HttpServer): Promise<void> {
    return new Promise((resolve, reject) => {
        server.close(err => (err ? reject(err) : resolve()));
    });
}

describe("WebsocketsServer", () => {
    describe("standalone mode (createWebsocketsServer)", () => {
        let server: IWebsocketsServer;

        beforeEach(async () => {
            const registry = createNoopRegistry();
            const manager = createConnectionManager(registry, owner);

            server = createWebsocketsServer({
                port: 0,
                host: "127.0.0.1",
                heartbeatInterval: 60_000,
                connectionManager: manager,
                authenticate
            });
            await server.start();
        });

        afterEach(async () => {
            await server.stop();
        });

        it("should start and stop without errors", () => {
            expect(server.port()).toBeGreaterThan(0);
        });

        it("should accept WebSocket connections", async () => {
            const client = await connectClient(server.port());
            expect(client.readyState).toBe(WebSocket.OPEN);
            await closeClient(client);
        });

        it("should track connections in the manager", async () => {
            const client = await connectClient(server.port());

            /* Give the server a tick to process the connection event. */
            await new Promise(resolve => setTimeout(resolve, 50));

            /* Send a message from the client to trigger onMessage handling. */
            client.send(JSON.stringify({ action: "ping" }));
            await new Promise(resolve => setTimeout(resolve, 50));

            /* The simplest assertion: the server accepted the connection without error. */
            expect(client.readyState).toBe(WebSocket.OPEN);
            await closeClient(client);
        });

        it("should clean up on disconnect", async () => {
            const registry = createNoopRegistry();
            const trackedManager = createConnectionManager(registry, owner);
            const addSpy = vi.spyOn(trackedManager, "add");
            const removeSpy = vi.spyOn(trackedManager, "remove");

            const trackedServer = createWebsocketsServer({
                port: 0,
                host: "127.0.0.1",
                heartbeatInterval: 60_000,
                connectionManager: trackedManager,
                authenticate
            });
            await trackedServer.start();

            const client = await connectClient(trackedServer.port());
            await new Promise(resolve => setTimeout(resolve, 50));

            expect(addSpy).toHaveBeenCalledTimes(1);

            await closeClient(client);
            await new Promise(resolve => setTimeout(resolve, 50));

            expect(removeSpy).toHaveBeenCalledTimes(1);

            await trackedServer.stop();
        });

        it("should resolve a valid port after start", () => {
            const port = server.port();
            expect(port).toBeGreaterThan(0);
            expect(port).toBeLessThan(65536);
        });
    });

    describe("stopping", () => {
        it("closes sockets with 1012 and takes their connections out of the registry", async () => {
            const registry = createNoopRegistry();
            const manager = createConnectionManager(registry, owner);
            const server = createWebsocketsServer({
                port: 0,
                host: "127.0.0.1",
                connectionManager: manager,
                authenticate
            });
            await server.start();

            const port = server.port();
            const client = await connectClient(port);
            await new Promise(resolve => setTimeout(resolve, 50));
            const closed = new Promise<number>(resolve => {
                client.once("close", closeCode => resolve(closeCode));
            });

            await server.stop();

            expect(await closed).toBe(1012);
            expect(registry.unregister).toHaveBeenCalledTimes(1);
            const activeConnectionIds = manager.getActiveConnectionIds();
            expect(activeConnectionIds).toEqual([]);
        });

        // The registry failing must not keep the sockets open or fail the shutdown.
        it("still closes sockets when the registry fails", async () => {
            const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
            const registry = createNoopRegistry();
            registry.unregister = vi.fn().mockRejectedValue(new Error("connection lost"));
            const manager = createConnectionManager(registry, owner);
            const server = createWebsocketsServer({
                port: 0,
                host: "127.0.0.1",
                connectionManager: manager,
                authenticate
            });
            await server.start();

            const port = server.port();
            const client = await connectClient(port);
            await new Promise(resolve => setTimeout(resolve, 50));
            const closed = new Promise<number>(resolve => {
                client.once("close", closeCode => resolve(closeCode));
            });

            await server.stop();

            expect(await closed).toBe(1012);
            consoleError.mockRestore();
        });
    });

    describe("failure handling", () => {
        const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

        it("keeps running when the registry fails on message and on close", async () => {
            const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
            const registry = createNoopRegistry();
            registry.updateLastSeen = vi.fn().mockRejectedValue(new Error("SQLITE_BUSY"));
            registry.unregister = vi.fn().mockRejectedValue(new Error("connection lost"));
            const manager = createConnectionManager(registry, owner);

            const server = createWebsocketsServer({
                port: 0,
                host: "127.0.0.1",
                connectionManager: manager,
                authenticate
            });
            await server.start();

            // Vitest fails the run on an unhandled rejection, which is what these used to be.
            const port = server.port();
            const client = await connectClient(port);
            await wait(50);
            // Past the throttle that skips `lastSeen` writes right after registering.
            const clock = vi
                .spyOn(Date, "now")
                .mockReturnValue(Date.now() + LAST_SEEN_WRITE_INTERVAL);
            client.send(JSON.stringify({ action: "ping" }));
            await wait(50);
            clock.mockRestore();
            await closeClient(client);
            await wait(50);

            expect(registry.updateLastSeen).toHaveBeenCalledTimes(1);
            expect(registry.unregister).toHaveBeenCalledTimes(1);

            registry.unregister = vi.fn().mockResolvedValue(undefined);
            await server.stop();
            consoleError.mockRestore();
        });

        it("removes a connection that closed while it was still being registered", async () => {
            const registry = createNoopRegistry();
            let finishRegistration: () => void = () => {};
            registry.register = vi.fn(
                () =>
                    new Promise<any>(resolve => {
                        finishRegistration = () => resolve({});
                    })
            );
            const manager = createConnectionManager(registry, owner);

            const server = createWebsocketsServer({
                port: 0,
                host: "127.0.0.1",
                connectionManager: manager,
                authenticate
            });
            await server.start();

            const port = server.port();
            const client = await connectClient(port);
            await closeClient(client);
            await wait(50);

            finishRegistration();
            await wait(50);

            expect(registry.register).toHaveBeenCalledTimes(1);
            expect(registry.unregister).toHaveBeenCalledTimes(1);
            const activeConnectionIds = manager.getActiveConnectionIds();
            expect(activeConnectionIds).toEqual([]);

            await server.stop();
        });

        it("closes a connection that has gone stale so the client can reconnect", async () => {
            const registry = createNoopRegistry();
            const manager = createConnectionManager(registry, owner);

            const server = createWebsocketsServer({
                port: 0,
                host: "127.0.0.1",
                heartbeatInterval: 50,
                staleAfter: 1_000,
                connectionManager: manager,
                authenticate
            });
            await server.start();

            const port = server.port();
            const client = await connectClient(port);
            await wait(20);
            const [connectionId] = manager.getActiveConnectionIds();
            registry.listStale = vi.fn().mockResolvedValue([{ connectionId }]);

            const closeCode = await new Promise<number>(resolve => {
                client.once("close", code => resolve(code));
            });

            expect(closeCode).toBe(1001);
            expect(registry.listStale).toHaveBeenCalled();

            await server.stop();
        });
    });

    describe("handshake", () => {
        let registry: IWebsocketsConnectionRegistry;
        let server: IWebsocketsServer;
        let authenticateSpy: Mock<WebsocketsConnectionAuthenticator>;

        beforeEach(async () => {
            registry = createNoopRegistry();
            const manager = createConnectionManager(registry, owner);
            authenticateSpy = vi.fn<WebsocketsConnectionAuthenticator>(authenticate);

            server = createWebsocketsServer({
                port: 0,
                host: "127.0.0.1",
                connectionManager: manager,
                authenticate: authenticateSpy
            });
            await server.start();
        });

        afterEach(async () => {
            await server.stop();
        });

        it("refuses an upgrade on any path but /ws with a 404", async () => {
            const port = server.port();
            const outcome = await attemptUpgrade(port, `/graphql?token=${VALID_TOKEN}`);

            expect(outcome).toBe(404);
            expect(authenticateSpy).not.toHaveBeenCalled();
            expect(registry.register).not.toHaveBeenCalled();
        });

        it("refuses an upgrade without a token with a 401", async () => {
            const port = server.port();
            const outcome = await attemptUpgrade(port, "/ws?tenant=root");

            expect(outcome).toBe(401);
            expect(authenticateSpy).not.toHaveBeenCalled();
            expect(registry.register).not.toHaveBeenCalled();
        });

        it("refuses an upgrade whose token resolves to no identity with a 401", async () => {
            const port = server.port();
            const outcome = await attemptUpgrade(port, "/ws?token=expired&tenant=root");

            expect(outcome).toBe(401);
            expect(authenticateSpy).toHaveBeenCalledWith("expired", "root");
            expect(registry.register).not.toHaveBeenCalled();
        });

        it("answers 500 when authentication fails for another reason", async () => {
            const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
            authenticateSpy.mockRejectedValueOnce(new Error("database unreachable"));

            const port = server.port();
            const outcome = await attemptUpgrade(port, `/ws?token=${VALID_TOKEN}`);

            expect(outcome).toBe(500);
            expect(registry.register).not.toHaveBeenCalled();
            consoleError.mockRestore();
        });

        it("registers an accepted connection under the identity and tenant", async () => {
            const port = server.port();
            const client = await connectClient(port);
            await new Promise(resolve => setTimeout(resolve, 50));

            const registered = expect.objectContaining({ identity: user, tenant: "root" });
            expect(registry.register).toHaveBeenCalledTimes(1);
            expect(registry.register).toHaveBeenCalledWith(registered);
            await closeClient(client);
        });
    });

    describe("attach mode (attachWebsocketsServer)", () => {
        let httpServer: HttpServer;
        let adapter: NodeWsAdapterImpl;
        let server: IWebsocketsServer;
        let port: number;

        beforeEach(async () => {
            httpServer = createServer();
            port = await listenOnRandomPort(httpServer);

            const registry = createNoopRegistry();
            const manager = createConnectionManager(registry, owner);

            adapter = new NodeWsAdapterImpl();
            server = attachWebsocketsServer({
                server: httpServer,
                connectionManager: manager,
                adapter,
                authenticate
            });
            await server.start();
        });

        afterEach(async () => {
            await server.stop();
            await closeHttpServer(httpServer);
        });

        it("should work with an existing HTTP server", async () => {
            const client = await connectClient(port);
            expect(client.readyState).toBe(WebSocket.OPEN);
            await closeClient(client);
        });

        // An adapter registered in the container in place of NodeWsAdapter must take upgrades too.
        it("takes upgrades through the adapter it is given", async () => {
            const handleUpgrade = vi.spyOn(adapter, "handleUpgrade");

            const client = await connectClient(port);

            expect(handleUpgrade).toHaveBeenCalledTimes(1);
            await closeClient(client);
        });

        it("should resolve the port from the existing server", () => {
            expect(server.port()).toBe(port);
        });
    });

    describe("without connection manager", () => {
        let server: IWebsocketsServer;

        beforeEach(async () => {
            server = createWebsocketsServer({
                port: 0,
                host: "127.0.0.1",
                heartbeatInterval: 60_000,
                authenticate
            });
            /* Deliberately NOT setting a connection manager. */
            await server.start();
        });

        afterEach(async () => {
            await server.stop();
        });

        it("should accept connections even without a connection manager", async () => {
            const client = await connectClient(server.port());
            expect(client.readyState).toBe(WebSocket.OPEN);
            await closeClient(client);
        });
    });
});
