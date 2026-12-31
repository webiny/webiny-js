import { afterEach, describe, expect, it, vi } from "vitest";
import type { Knex } from "knex";
import { WebSocket } from "ws";
import { createServer } from "./createServer.js";
import { createPgServer } from "./createPgServer.js";
import { installAndLogIn } from "./installAndLogIn.js";

/**
 * The server holds its live sockets in the root, in memory; the connections' rows are a storage, in
 * request containers. Each change to a row (a socket that connects or closes, the heartbeat's sweep
 * of stale connections) runs in a request container the server dispatches, on that request's
 * registry. These run the real server, on both SQL storages.
 */

const TABLE = "WebsocketsConnections";

/* The heartbeat's interval: each tick sweeps the connections not seen for 15 minutes. */
const HEARTBEAT_MS = 60_000;

/* Older than any cutoff the API ever had for a connection's age. */
const FOUR_HOURS_MS = 4 * 60 * 60_000;

const CREATE_ROLE = /* GraphQL */ `
    mutation CreateRole($data: SecurityRoleCreateInput!) {
        security {
            createRole(data: $data) {
                data {
                    id
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

const LIST_CONNECTIONS = /* GraphQL */ `
    query ListConnections {
        websockets {
            listConnections {
                data {
                    connectionId
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

const DISCONNECT = /* GraphQL */ `
    mutation Disconnect($connections: [String!]!) {
        websockets {
            disconnect(connections: $connections) {
                data {
                    connectionId
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

interface Row {
    connectionId: string;
    owner: string | null;
}

/*
 * The test keeps the timers faked (so it fires the heartbeat when it wants), so it can't sleep: it
 * yields to I/O with setImmediate, and gives up after 10 real seconds.
 */
const waitFor = async (label: string, check: () => Promise<boolean>): Promise<void> => {
    const giveUpAt = Date.now() + 10_000;
    while (Date.now() < giveUpAt) {
        if (await check()) {
            return;
        }
        await new Promise(resolve => setImmediate(resolve));
    }
    throw new Error(`Timed out waiting for ${label}.`);
};

const connect = (port: number, token: string): Promise<WebSocket> => {
    return new Promise((resolve, reject) => {
        const query = new URLSearchParams({ token, tenant: "root" });
        const socket = new WebSocket(`ws://127.0.0.1:${port}/ws?${query}`);
        socket.once("open", () => resolve(socket));
        socket.once("error", reject);
    });
};

const readRows = (knex: Knex): Promise<Row[]> => {
    return knex<Row>(TABLE).select("connectionId", "owner");
};

/** A row another process left behind an hour ago: the heartbeat must sweep it. */
const insertStaleRow = async (knex: Knex): Promise<void> => {
    const anHourAgo = new Date(Date.now() - 60 * 60_000).toISOString();
    await knex(TABLE).insert({
        connectionId: "stale-connection",
        identityId: "someone",
        identityDisplayName: "Someone",
        identityType: "admin",
        tenant: "root",
        endpoint: "ws://127.0.0.1",
        connectedOn: anHourAgo,
        lastSeen: anHourAgo,
        owner: "gone-process"
    });
};

type TestServer =
    | Awaited<ReturnType<typeof createServer>>
    | Awaited<ReturnType<typeof createPgServer>>;

const runConnectionLifecycle = async (server: TestServer) => {
    const { knex } = server;
    // The server takes an upgrade only with a token that resolves to an identity: the admin's.
    const token = await installAndLogIn(server);

    // Connect: the row is written, owned by this process.
    const socket = await connect(server.port, token);
    await waitFor("the connection's row", async () => (await readRows(knex)).length === 1);
    const [live] = await readRows(knex);
    expect(live.owner).toBeTruthy();

    // A heartbeat tick sweeps the stale row and leaves the live one.
    await insertStaleRow(knex);
    await vi.advanceTimersByTimeAsync(HEARTBEAT_MS);
    await waitFor("the stale row to be swept", async () => {
        const ids = (await readRows(knex)).map(row => row.connectionId);
        return !ids.includes("stale-connection");
    });
    expect((await readRows(knex)).map(row => row.connectionId)).toEqual([live.connectionId]);

    // Disconnect: the row is removed.
    socket.close();
    await waitFor("the row to be removed", async () => (await readRows(knex)).length === 0);
};

/*
 * A tab open for longer than 3 hours. Its row says it connected 4 hours ago; `lastSeen` stays
 * recent, as the tab's pings keep it.
 */
const runOldConnection = async (server: TestServer) => {
    const token = await installAndLogIn(server);
    const socket = await connect(server.port, token);
    try {
        await useOldConnection(server, token, socket);
    } finally {
        // The server can't close while a socket is open, and would hide why the test failed.
        socket.terminate();
    }
};

const useOldConnection = async (server: TestServer, token: string, socket: WebSocket) => {
    const { knex } = server;
    const actions: string[] = [];
    socket.on("message", raw => {
        const message = JSON.parse(raw.toString());
        actions.push(message.action);
    });
    await waitFor("the connection's row", async () => (await readRows(knex)).length === 1);
    const [{ connectionId }] = await readRows(knex);
    const fourHoursAgo = new Date(Date.now() - FOUR_HOURS_MS).toISOString();
    await knex(TABLE).where({ connectionId }).update({ connectedOn: fourHoursAgo });

    // A message a request causes: creating a role tells the user's open tabs about it.
    const created = await server.graphql(
        CREATE_ROLE,
        { data: { name: "Editor", slug: "editor", description: "", permissions: [] } },
        token
    );
    expect(created.body.data.security.createRole.error).toBeNull();
    expect(socket.readyState).toBe(WebSocket.OPEN);
    await waitFor("the message to arrive", async () => actions.includes("record.changed"));

    // The connection is listed, and can be disconnected.
    const listed = await server.graphql(LIST_CONNECTIONS, {}, token);
    expect(listed.body.data.websockets.listConnections).toEqual({
        data: [{ connectionId }],
        error: null
    });
    const disconnected = await server.graphql(DISCONNECT, { connections: [connectionId] }, token);
    expect(disconnected.body.data.websockets.disconnect).toEqual({
        data: [{ connectionId }],
        error: null
    });
    await waitFor("the socket to close", async () => socket.readyState === WebSocket.CLOSED);
    expect(actions).toContain("forcedDisconnect");
    expect(await readRows(knex)).toEqual([]);
};

describe("api-composition-standalone-sql — websocket connections", () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it("on SQLite, writes a connection's row, sweeps stale rows and removes it on close", async () => {
        const server = await createServer(() => [], {}, { keepFakeTimers: true });
        try {
            await server.knex(TABLE).delete();
            await runConnectionLifecycle(server);
        } finally {
            await server.close();
        }
    });

    it("on PGlite, writes a connection's row, sweeps stale rows and removes it on close", async () => {
        const server = await createPgServer({ keepFakeTimers: true });
        try {
            await runConnectionLifecycle(server);
        } finally {
            await server.close();
        }
    });

    it("on SQLite, sends to a connection opened 4 hours ago, lists it and disconnects it", async () => {
        const server = await createServer();
        try {
            await server.knex(TABLE).delete();
            await runOldConnection(server);
        } finally {
            await server.close();
        }
    });

    it("on PGlite, sends to a connection opened 4 hours ago, lists it and disconnects it", async () => {
        const server = await createPgServer();
        try {
            await runOldConnection(server);
        } finally {
            await server.close();
        }
    });
});
