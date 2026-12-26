import type { AddressInfo } from "node:net";
import os from "node:os";
import nodePath from "node:path";
import knexLib, { type Knex } from "knex";
import { vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import type { SqlStorage } from "@webiny/api-core-sql";
import { createPgStorage } from "@webiny/api-storage-pg";
import { createSqliteStorage } from "@webiny/api-storage-sqlite";
import { createSqlApiHandler } from "~/createWebinyApiHandler.js";
import { acoPg, headlessCmsPg } from "./createPgServer.js";
import type { GraphQLResult } from "./createServer.js";
import { diskFileStorage } from "./diskFileStorage.js";
import { selfHostedAuth } from "./selfHostedAuth.js";

/** DDL: what a schema-managed server must never run after it started. */
const DDL = /^\s*(create|alter|drop|comment)\s/i;

export interface StartedPglite {
    /** A connection as `createPgConnection` builds it for `<Infra.Core.Pglite>` (one at a time). */
    knex: Knex;
    /** The statements sent on `knex`. A server started on it clears them once it started. */
    statements: string[];
    /** The port it is served on, on 127.0.0.1. */
    port: number;
    stop(): Promise<void>;
}

/** A fresh in-memory Postgres, served over the wire protocol, as `<Infra.Core.Pglite>` runs it. */
export const startPglite = async (): Promise<StartedPglite> => {
    const db = await PGlite.create();
    const socketServer = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1" });
    await socketServer.start();

    const port = (socketServer as unknown as { port: number }).port;
    const knex: Knex = knexLib({
        client: "pg",
        connection: {
            host: "127.0.0.1",
            port,
            user: "postgres",
            password: "postgres",
            database: "postgres"
        },
        pool: { min: 1, max: 1 }
    });
    const statements: string[] = [];
    knex.on("query", (query: { sql: string }) => {
        statements.push(query.sql);
    });

    return {
        knex,
        statements,
        port,
        stop: async () => {
            await knex.destroy();
            await socketServer.stop();
            await db.close();
        }
    };
};

export interface CreateMultiStorageServerOptions {
    /**
     * The main storage, root's: the SQL test preset's SQLite, or a PGlite of its own. `null`: none,
     * as a project with tenant storages only has it.
     */
    defaultStorage: "sqlite" | "pglite" | null;
    /** The ids of the extra storages, each a PGlite of its own. */
    extraStorages: string[];
    /** The ids of the extra storages that are retired. */
    retired?: string[];
    /** The extra storage marked as the default one. */
    flagged?: string;
    /**
     * Builds an extra storage on its database. Default: `createPgStorage` on the database's own
     * connection.
     */
    createExtraStorage?: (id: string, database: StartedPglite) => SqlStorage;
    /** More extensions, next to the Postgres CMS and ACO modules. */
    extensions?: unknown[];
    /** Env overrides, applied after the defaults. */
    env?: Record<string, string>;
    /**
     * PGlite databases to run on instead of fresh ones, by storage id (`default` for the default
     * storage): another server's, to start again on the same data. `close` leaves them running.
     */
    databases?: Record<string, StartedPglite>;
}

export interface RequestOptions {
    token?: string;
    /** The `x-tenant` header. Default: root. */
    tenant?: string;
    /** Default: `/graphql`. */
    path?: string;
}

/**
 * Boots the full standalone server with a default storage and extra PGlite storages, the way a
 * project with `<Infra.Core.Sqlite>` (or `<Infra.Core.Pglite>`) and
 * `<Infra.Core.TenantStorage.Pglite>` runs: one process, one connection per storage. The project's
 * extensions include `<HeadlessCmsPg />` and `<AcoPg />`, which register only in scopes on a
 * Postgres storage. Returns a GraphQL client, each storage's connection (`connections.default`,
 * `connections[id]`), and `close`.
 */
export const createMultiStorageServer = async (options: CreateMultiStorageServerOptions) => {
    const started: StartedPglite[] = [];
    // Connections a storage opened of its own (`createExtraStorage`), closed before the databases.
    const ownConnections: Knex[] = [];
    const stopDatabases = async () => {
        for (const knex of ownConnections) {
            await knex.destroy();
        }
        for (const database of started) {
            await database.stop();
        }
        vi.unstubAllEnvs();
    };

    /*
     * The storages' process-wide memory (which tables exist, CMS scopes) may be of an earlier
     * test's databases: forget it, as the SQL test setups do between tests.
     */
    const managers = ((globalThis as Record<string, unknown>).__sqlTableManagers ?? []) as {
        reset(): void;
    }[];
    managers.forEach(manager => manager.reset());

    const connections: Record<string, Knex> = {};
    const pglites: Record<string, StartedPglite> = {};
    const openDatabase = async (id: string): Promise<StartedPglite> => {
        const given = options.databases?.[id];
        if (given) {
            return given;
        }
        const database = await startPglite();
        started.push(database);
        return database;
    };
    let storage: SqlStorage | undefined;
    if (options.defaultStorage === "pglite") {
        const database = await openDatabase("default");
        pglites.default = database;
        connections.default = database.knex;
        storage = createPgStorage({ knex: database.knex });
    } else if (options.defaultStorage === "sqlite") {
        connections.default = globalThis.__testKnex;
        storage = createSqliteStorage({ knex: globalThis.__testKnex });
    }

    const storages: SqlStorage[] = [];
    const retired = new Set(options.retired ?? []);
    const createExtraStorage =
        options.createExtraStorage ??
        ((id: string, database: StartedPglite) => {
            return createPgStorage({
                knex: database.knex,
                id,
                label: `PGlite ${id}`,
                retired: retired.has(id),
                isDefault: id === options.flagged
            });
        });
    for (const id of options.extraStorages) {
        const database = await openDatabase(id);
        pglites[id] = database;
        const extra = createExtraStorage(id, database);
        if (extra.knex !== database.knex) {
            ownConnections.push(extra.knex);
        }
        connections[id] = extra.knex;
        storages.push(extra);
    }

    // The server arms in-process timers at start; faked while it starts, they never fire.
    vi.useFakeTimers({ toFake: ["setTimeout", "setInterval"] });
    vi.stubEnv("WEBINY_API_URL", "http://localhost:3002");
    vi.stubEnv(
        "WEBINY_LOCAL_STORAGE_PATH",
        nodePath.join(os.tmpdir(), "webiny-standalone-multi-storage-tests")
    );
    vi.stubEnv("WEBINY_UPLOAD_SECRET", "test-upload-secret");
    vi.stubEnv("WEBINY_SELF_HOSTED_AUTH_SECRET", "test-signing-secret");
    vi.stubEnv("WEBINY_ENCRYPTION_PASSPHRASE", "test-encryption-passphrase");
    vi.stubEnv("WEBINY_HASHING_PEPPER", "test-hashing-pepper");
    for (const [name, value] of Object.entries(options.env ?? {})) {
        vi.stubEnv(name, value);
    }

    const extensions = [
        ...diskFileStorage,
        ...selfHostedAuth,
        headlessCmsPg,
        acoPg,
        ...(options.extensions ?? [])
    ];
    let server: Awaited<ReturnType<typeof createSqlApiHandler>>;
    try {
        server = await createSqlApiHandler({
            extensions: () => extensions,
            storage,
            storages
        });
    } catch (error) {
        await stopDatabases();
        throw error;
    } finally {
        vi.useRealTimers();
    }
    // From here on, only what requests send.
    for (const database of Object.values(pglites)) {
        database.statements.length = 0;
    }

    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as AddressInfo;

    const graphql = async (
        query: string,
        variables: Record<string, unknown> = {},
        requestOptions: RequestOptions = {}
    ): Promise<GraphQLResult> => {
        const headers: Record<string, string> = {
            "content-type": "application/json",
            "x-tenant": requestOptions.tenant ?? "root"
        };
        if (requestOptions.token) {
            headers["authorization"] = `Bearer ${requestOptions.token}`;
        }
        const response = await fetch(
            `http://127.0.0.1:${port}${requestOptions.path ?? "/graphql"}`,
            { method: "POST", headers, body: JSON.stringify({ query, variables }) }
        );
        const raw = await response.text();
        return { statusCode: response.status, raw, body: JSON.parse(raw) };
    };

    /** The DDL a PGlite storage ran since the server started. */
    const ddlAfterStart = (id: string): string[] => {
        return (pglites[id]?.statements ?? []).filter(sql => DDL.test(sql));
    };

    const close = async () => {
        server.closeAllConnections();
        await new Promise<void>(resolve => server.close(() => resolve()));
        await stopDatabases();
    };

    return { graphql, connections, databases: pglites, ddlAfterStart, close, port };
};

export type MultiStorageServer = Awaited<ReturnType<typeof createMultiStorageServer>>;
