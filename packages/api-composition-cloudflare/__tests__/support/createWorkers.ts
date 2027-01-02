import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { AcoPgExtension } from "@webiny/api-aco-pg";
import { HeadlessCmsPgExtension } from "@webiny/api-headless-cms-pg";
import { createPgConnection } from "@webiny/api-storage-pg";
import { createRegisterExtensionPlugin } from "@webiny/handler";
import { SelfHostedAuthExtension } from "@webiny/self-hosted-auth";
import { SelfHostedAuthSqlExtension } from "@webiny/self-hosted-auth-sql";
import type { Knex } from "knex";
import { vi } from "vitest";
import { createApiObject } from "~/index.js";
import { createSetupWorker } from "~/index.js";
import type { CloudflareApiConfig } from "~/index.js";
import type { PgSettings } from "~/index.js";
import router from "~/router.js";
import { FakeApiObjects } from "./FakeApiObjects.js";

const OBJECT_NAMES = ["one", "two", "three"];
const SETUP_TOKEN = "test-setup-token";

const project = [
    createRegisterExtensionPlugin(ctx => SelfHostedAuthExtension.register(ctx.container)),
    createRegisterExtensionPlugin(ctx => SelfHostedAuthSqlExtension.register(ctx.container)),
    createRegisterExtensionPlugin(ctx => HeadlessCmsPgExtension.register(ctx.container)),
    createRegisterExtensionPlugin(ctx => AcoPgExtension.register(ctx.container))
];

export interface CreateWorkersOptions {
    extensions?: typeof project;
    // Opens the socket of each database connection. Default: Node's.
    openSocket?: () => unknown;
    onPool?: (knex: Knex) => void;
    // Changes the settings of each connection pool before it opens. `local` is the test's database.
    onConnect?: (settings: PgSettings, local: PgSettings) => PgSettings;
}

/*
 * The three Workers as a project builds them, on an empty in-memory Postgres. Only Cloudflare's
 * runtime is replaced. `queries` collects every statement any of them sends.
 */
export const createWorkers = async (options: CreateWorkersOptions = {}) => {
    const db = await PGlite.create();
    const database = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1", maxConnections: 20 });
    await database.start();

    // What an earlier test's database had isn't in this one.
    const managers = ((globalThis as Record<string, unknown>).__sqlTableManagers ?? []) as {
        reset(): void;
    }[];
    managers.forEach(manager => manager.reset());

    const { port } = database as unknown as { port: number };
    vi.stubEnv("WEBINY_PG_HOST", "127.0.0.1");
    vi.stubEnv("WEBINY_PG_PORT", String(port));
    vi.stubEnv("WEBINY_PG_USER", "postgres");
    vi.stubEnv("WEBINY_PG_PASSWORD", "postgres");
    vi.stubEnv("WEBINY_PG_DATABASE", "postgres");
    vi.stubEnv("WEBINY_API_URL", "https://api.example.com");
    vi.stubEnv("WEBINY_UPLOAD_SECRET", "test-upload-secret");
    vi.stubEnv("WEBINY_SELF_HOSTED_AUTH_SECRET", "test-signing-secret");
    vi.stubEnv("WEBINY_ENCRYPTION_PASSPHRASE", "test-encryption-passphrase");
    vi.stubEnv("WEBINY_HASHING_PEPPER", "test-hashing-pepper");
    vi.stubEnv("WEBINY_SETUP_TOKEN", SETUP_TOKEN);

    const local: PgSettings = { WEBINY_PG_HOST: "127.0.0.1", WEBINY_PG_PORT: String(port) };
    const queries: string[] = [];
    const pools: Knex[] = [];
    const config: CloudflareApiConfig = {
        extensions: () => [...project, ...(options.extensions ?? [])],
        connect: (settings: PgSettings) => {
            const connection: Record<string, unknown> = {};
            if (options.openSocket) {
                connection.stream = options.openSocket;
            }
            const env = options.onConnect?.(settings, local) ?? settings;
            const knex = createPgConnection({ env, connection });
            options.onPool?.(knex);
            knex.on("query", (query: { sql: string }) => queries.push(query.sql));
            pools.push(knex);
            return knex;
        }
    };

    const objects = new FakeApiObjects(createApiObject(config));
    const setupWorker = createSetupWorker(config);

    const callSetup = async (path: string, body?: unknown, token: string | null = SETUP_TOKEN) => {
        const headers = new Headers();
        if (token) {
            headers.set("authorization", `Bearer ${token}`);
        }
        const request = new Request(`https://setup.example.com${path}`, {
            method: "POST",
            headers,
            body: body === undefined ? undefined : JSON.stringify(body)
        });
        return setupWorker.fetch(request, { API_OBJECTS: objects });
    };

    const send = (path: string, init?: RequestInit, names = OBJECT_NAMES) => {
        const request = new Request(`https://api.example.com${path}`, init);
        return router.fetch(request, {
            API_OBJECTS: objects,
            WEBINY_API_OBJECTS: names.join(",")
        });
    };

    const graphql = async (
        query: string,
        variables: Record<string, unknown> = {},
        token?: string,
        path = "/graphql"
    ) => {
        const headers = new Headers({ "content-type": "application/json", "x-tenant": "root" });
        if (token) {
            headers.set("authorization", `Bearer ${token}`);
        }
        const response = await send(path, {
            method: "POST",
            headers,
            body: JSON.stringify({ query, variables })
        });
        // The tests read into the response by path, so the body is left untyped.
        const body: any = await response.json();
        return { response, body };
    };

    const countTables = async (): Promise<number> => {
        const result = await db.query<{ count: number }>(
            "SELECT count(*)::int AS count FROM pg_tables WHERE schemaname = 'public'"
        );
        return result.rows[0].count;
    };

    const close = async () => {
        await Promise.all(pools.map(knex => knex.destroy()));
        await database.stop();
        await db.close();
        vi.unstubAllEnvs();
    };

    return { objects, queries, callSetup, send, graphql, countTables, close };
};

export type TestWorkers = Awaited<ReturnType<typeof createWorkers>>;
