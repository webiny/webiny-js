import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Knex } from "knex";
import { ServiceDiscovery } from "@webiny/api-core/features/serviceDiscovery/index.js";
import { createAwsPgApiHandler, SQL_SCHEMA_SETUP_EVENT_IDENTIFIER } from "~/index.js";
import { createLambdaPgConnection } from "~/connection/createLambdaPgConnection.js";
import { getSchemaSetupPgConnectionOptions } from "~/connection/schemaSetupPgEnv.js";
import { SchemaSetupUser } from "~/schemaSetup/index.js";
import { postgresModules, startPglite } from "./startPglite.js";

/**
 * The connection the schema setup runs on, when it isn't the API's: behind a pooler, the API may go
 * through its transaction-mode port (6543) as an app role, and the setup through its session-mode
 * port (5432) as the role that owns the schema, with its own password.
 */

const POOLER = "pooler.db.example.com";
const APP_SECRET = "arn:aws:secretsmanager:eu-west-1:123456789012:secret:webiny-app-AbCdEf";
const MIGRATOR_SECRET =
    "arn:aws:secretsmanager:eu-west-1:123456789012:secret:webiny-migrator-GhIjKl";

/* The env the API's functions get, and what the schema-setup function gets on top. */
const API_ENV = {
    WEBINY_PG_HOST: POOLER,
    WEBINY_PG_PORT: "6543",
    WEBINY_PG_DATABASE: "postgres",
    WEBINY_PG_USER: "app_role",
    WEBINY_PG_SECRET_ARN: APP_SECRET,
    WEBINY_PG_SSL: "true"
};
const SETUP_ENV = {
    WEBINY_PG_SETUP_PORT: "5432",
    WEBINY_PG_SETUP_USER: "owner_role",
    WEBINY_PG_SETUP_SECRET_ARN: MIGRATOR_SECRET
};

/* The settings knex opens a connection with: what the client would send to the server. */
const connectionSettings = async (knex: Knex) => {
    const connection = knex.client.config.connection as () => Promise<Knex.PgConnectionConfig>;
    try {
        return await connection();
    } finally {
        await knex.destroy();
    }
};

describe("the schema setup's own connection settings", () => {
    it("connects as the API does, on the writer, when nothing of its own is set", () => {
        const env = { ...API_ENV, WEBINY_PG_WRITER_HOST: "writer.example.com" };

        expect(getSchemaSetupPgConnectionOptions(env)).toEqual({
            env,
            host: "writer.example.com"
        });
        expect(getSchemaSetupPgConnectionOptions(API_ENV)).toEqual({
            env: API_ENV,
            host: POOLER
        });
    });

    it("uses its own port, user and secret, on the API's host", () => {
        const { env, host } = getSchemaSetupPgConnectionOptions({ ...API_ENV, ...SETUP_ENV });

        expect(host).toBe(POOLER);
        expect(env).toMatchObject({
            WEBINY_PG_HOST: POOLER,
            WEBINY_PG_PORT: "5432",
            WEBINY_PG_USER: "owner_role",
            WEBINY_PG_SECRET_ARN: MIGRATOR_SECRET,
            WEBINY_PG_DATABASE: "postgres",
            WEBINY_PG_SSL: "true"
        });
    });

    it("never logs in with the API's password when it has a password of its own", () => {
        const { env } = getSchemaSetupPgConnectionOptions({
            ...API_ENV,
            WEBINY_PG_PASSWORD: "app-password",
            WEBINY_PG_SETUP_SECRET_ARN: MIGRATOR_SECRET
        });
        expect(env.WEBINY_PG_PASSWORD).toBeUndefined();
        expect(env.WEBINY_PG_SECRET_ARN).toBe(MIGRATOR_SECRET);

        const local = getSchemaSetupPgConnectionOptions({
            ...API_ENV,
            WEBINY_PG_SETUP_PASSWORD: "migrator-password"
        });
        expect(local.env.WEBINY_PG_PASSWORD).toBe("migrator-password");
        expect(local.env.WEBINY_PG_SECRET_ARN).toBeUndefined();
    });

    it("prefers its own host over the writer's", () => {
        const { host } = getSchemaSetupPgConnectionOptions({
            ...API_ENV,
            WEBINY_PG_WRITER_HOST: "writer.example.com",
            WEBINY_PG_SETUP_HOST: "setup.example.com"
        });
        expect(host).toBe("setup.example.com");
    });

    it("refuses its own port, user or password next to a connection string", () => {
        expect(() =>
            getSchemaSetupPgConnectionOptions({
                WEBINY_PG_CONNECTION_STRING: "postgres://app@db.example.com:6543/postgres",
                WEBINY_PG_SETUP_USER: "owner_role"
            })
        ).toThrow(
            "WEBINY_PG_SETUP_USER can't be combined with WEBINY_PG_CONNECTION_STRING. Set the API's connection with WEBINY_PG_HOST, WEBINY_PG_PORT and WEBINY_PG_USER instead."
        );
    });

    it("gives the setup's client another port and user than the API's", async () => {
        const env = {
            ...API_ENV,
            WEBINY_PG_PASSWORD: "app-password",
            ...SETUP_ENV,
            WEBINY_PG_SETUP_SECRET_ARN: "",
            WEBINY_PG_SETUP_PASSWORD: "migrator-password"
        };

        const api = await connectionSettings(createLambdaPgConnection({ env }));
        const setup = await connectionSettings(
            createLambdaPgConnection(getSchemaSetupPgConnectionOptions(env))
        );

        expect(api).toMatchObject({
            host: POOLER,
            port: 6543,
            user: "app_role",
            password: "app-password",
            ssl: true
        });
        expect(setup).toMatchObject({
            host: POOLER,
            port: 5432,
            user: "owner_role",
            password: "migrator-password",
            ssl: true
        });
    });

    it("counts as the API's user unless it logs in as another one", () => {
        const isApiUser = (env: Record<string, string>) => SchemaSetupUser.fromEnv(env).isApiUser();
        expect(isApiUser(API_ENV)).toBe(true);
        expect(isApiUser({ ...API_ENV, ...SETUP_ENV })).toBe(false);
        expect(isApiUser({ ...API_ENV, WEBINY_PG_SETUP_USER: API_ENV.WEBINY_PG_USER })).toBe(true);
        // Its own port or password alone doesn't make it another user.
        expect(isApiUser({ ...API_ENV, WEBINY_PG_SETUP_PORT: "5432" })).toBe(true);
        expect(SchemaSetupUser.apiUser().isApiUser()).toBe(true);
    });
});

/**
 * The schema-setup event with the setup's own settings: they point at the database, the API's
 * point nowhere, so only a setup that uses its own connects. Logged in as another user than the
 * API's, it leaves its user's settings alone: `idle_session_timeout` there wouldn't reach the API's
 * sessions.
 */
describe("the schema-setup event on a connection of its own", () => {
    let pglite: Awaited<ReturnType<typeof startPglite>>;

    beforeAll(async () => {
        pglite = await startPglite();
        vi.stubEnv("WEBINY_PG_HOST", "127.0.0.1");
        // The API's port and password: nothing answers there, and they'd be refused.
        vi.stubEnv("WEBINY_PG_PORT", "1");
        vi.stubEnv("WEBINY_PG_PASSWORD", "app-password");
        vi.stubEnv("WEBINY_PG_DATABASE", "postgres");
        vi.stubEnv("WEBINY_PG_POOL_MAX", "1");
        vi.stubEnv("WEBINY_PG_RETRY_MS", "0");
        vi.stubEnv("WEBINY_PG_API_WAIT_MS", "0");
        vi.stubEnv("WEBINY_PG_SETUP_PORT", pglite.env.WEBINY_PG_PORT);
        vi.stubEnv("WEBINY_PG_SETUP_USER", "postgres");
        vi.stubEnv("WEBINY_PG_SETUP_PASSWORD", "postgres");
    });

    afterEach(() => {
        ServiceDiscovery.clear();
    });

    afterAll(async () => {
        await pglite.stop();
        vi.unstubAllEnvs();
    });

    const runSetup = () => {
        const handler = createAwsPgApiHandler({ extensions: () => postgresModules });
        return handler({ [SQL_SCHEMA_SETUP_EVENT_IDENTIFIER]: {} });
    };

    const readRoleConfig = async () => {
        const knex = pglite.createKnex();
        try {
            const result = await knex.raw(
                "SELECT rolconfig FROM pg_roles WHERE rolname = current_user"
            );
            return result.rows[0].rolconfig as string[] | null;
        } finally {
            await knex.destroy();
        }
    };

    it("sets the schema up as another user than the API's, and leaves that user's settings alone", async () => {
        vi.stubEnv("WEBINY_PG_USER", "app_role");

        const result = await runSetup();

        expect(result).toEqual({
            ok: true,
            done: ["core", "auditLogs", "websockets", "cms", "aco"]
        });
        expect(await readRoleConfig()).toBeNull();
    });

    it("sets idle_session_timeout when it logs in as the API's user", async () => {
        vi.stubEnv("WEBINY_PG_USER", "postgres");

        const result = await runSetup();

        expect(result.done).toContain("idle_session_timeout 600000 ms");
        expect(await readRoleConfig()).toContain("idle_session_timeout=600000");
    });
});
