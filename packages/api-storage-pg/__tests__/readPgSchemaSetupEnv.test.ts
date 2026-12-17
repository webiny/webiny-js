import { describe, expect, it } from "vitest";
import { readPgSchemaSetupEnv } from "~/readPgSchemaSetupEnv.js";

/*
 * A database behind a transaction-mode pooler (Supabase's Supavisor): the API on the transaction
 * port as the app's role, the schema setup on the session port as the role that owns the schema.
 */
const STORAGE_ENV = {
    WEBINY_PG_HOST: "pooler.example.com",
    WEBINY_PG_PORT: "6543",
    WEBINY_PG_USER: "webiny_app.ref",
    WEBINY_PG_PASSWORD: "app-password",
    WEBINY_PG_DATABASE: "postgres",
    WEBINY_PG_SSL_CA: "/path/to/ca.pem",
    WEBINY_PG_SCHEMA: "webiny"
};

describe("readPgSchemaSetupEnv", () => {
    it("is undefined when no WEBINY_PG_SETUP_* setting is set, so the setup uses the storage's connection", () => {
        expect(readPgSchemaSetupEnv(STORAGE_ENV)).toBeUndefined();
        expect(readPgSchemaSetupEnv({ ...STORAGE_ENV, WEBINY_PG_SETUP_USER: "" })).toBeUndefined();
    });

    it("replaces the storage's port, user and password, and keeps everything else", () => {
        const setupEnv = readPgSchemaSetupEnv({
            ...STORAGE_ENV,
            WEBINY_PG_SETUP_PORT: "5432",
            WEBINY_PG_SETUP_USER: "webiny_migrator.ref",
            WEBINY_PG_SETUP_PASSWORD: "migrator-password"
        });

        expect(setupEnv).toMatchObject({
            WEBINY_PG_HOST: "pooler.example.com",
            WEBINY_PG_PORT: "5432",
            WEBINY_PG_USER: "webiny_migrator.ref",
            WEBINY_PG_PASSWORD: "migrator-password",
            WEBINY_PG_DATABASE: "postgres",
            WEBINY_PG_SSL_CA: "/path/to/ca.pem",
            WEBINY_PG_SCHEMA: "webiny"
        });
    });

    it("replaces the host on its own", () => {
        expect(
            readPgSchemaSetupEnv({ ...STORAGE_ENV, WEBINY_PG_SETUP_HOST: "writer.example.com" })
        ).toMatchObject({
            WEBINY_PG_HOST: "writer.example.com",
            WEBINY_PG_PORT: "6543",
            WEBINY_PG_USER: "webiny_app.ref"
        });
    });

    it("refuses to be combined with a connection string, whose own settings would win", () => {
        expect(() =>
            readPgSchemaSetupEnv({
                WEBINY_PG_CONNECTION_STRING: "postgres://u:p@h:6543/db",
                WEBINY_PG_SETUP_PORT: "5432"
            })
        ).toThrow(
            "WEBINY_PG_SETUP_PORT can't be combined with WEBINY_PG_CONNECTION_STRING. Set the storage's connection with WEBINY_PG_HOST, WEBINY_PG_PORT and WEBINY_PG_USER instead."
        );
    });
});
