import { describe, expect, it } from "vitest";
import { readPgConnectionEnv } from "~/readPgConnectionEnv.js";
import { PgSchema } from "~/PgSchema.js";

describe("readPgConnectionEnv", () => {
    it("reads nothing from an empty env", () => {
        expect(readPgConnectionEnv({})).toEqual({
            connection: {},
            poolMax: undefined,
            retryMs: undefined
        });
    });

    it("reads the WEBINY_PG_* settings", () => {
        const env = readPgConnectionEnv({
            WEBINY_PG_HOST: "db.local",
            WEBINY_PG_PORT: "6543",
            WEBINY_PG_USER: "webiny",
            WEBINY_PG_PASSWORD: "secret",
            WEBINY_PG_DATABASE: "webiny_db",
            WEBINY_PG_SSL: "true",
            WEBINY_PG_APPLICATION_NAME: "api",
            WEBINY_PG_CONNECTION_TIMEOUT_MILLIS: "5000",
            WEBINY_PG_STATEMENT_TIMEOUT: "30000",
            WEBINY_PG_KEEP_ALIVE: "false",
            WEBINY_PG_POOL_MAX: "1",
            WEBINY_PG_RETRY_MS: "0"
        });

        expect(env).toEqual({
            connection: {
                host: "db.local",
                port: 6543,
                user: "webiny",
                password: "secret",
                database: "webiny_db",
                ssl: true,
                application_name: "api",
                connectionTimeoutMillis: 5000,
                statement_timeout: 30000,
                keepAlive: false
            },
            poolMax: 1,
            retryMs: 0
        });
    });

    it("reads the pool's minimum and the server's version", () => {
        const env = readPgConnectionEnv({ WEBINY_PG_POOL_MIN: "0", WEBINY_PG_VERSION: "18.0" });

        expect(env.poolMin).toBe(0);
        expect(env.version).toBe("18.0");
    });

    it("takes an empty minimum or version for an unset one", () => {
        const env = readPgConnectionEnv({ WEBINY_PG_POOL_MIN: "", WEBINY_PG_VERSION: "" });

        expect(env.poolMin).toBeUndefined();
        expect(env.version).toBeUndefined();
    });

    it("builds TLS options when a certificate setting is present, instead of WEBINY_PG_SSL", () => {
        const env = readPgConnectionEnv({
            WEBINY_PG_SSL: "true",
            WEBINY_PG_SSL_REJECT_UNAUTHORIZED: "false"
        });

        expect(env.connection.ssl).toEqual({ rejectUnauthorized: false });
    });

    it("ignores numbers that aren't numbers", () => {
        const env = readPgConnectionEnv({ WEBINY_PG_PORT: "abc", WEBINY_PG_POOL_MAX: "x" });

        expect(env.connection.port).toBeUndefined();
        expect(env.poolMax).toBeUndefined();
    });

    it("refuses TLS set both in the connection string and in WEBINY_PG_SSL* variables", () => {
        // node-postgres would let `sslmode` replace the CA, and the private CA would be dropped.
        expect(() =>
            readPgConnectionEnv({
                WEBINY_PG_CONNECTION_STRING: "postgres://u:p@db.local:5432/webiny?sslmode=require",
                WEBINY_PG_SSL_REJECT_UNAUTHORIZED: "true"
            })
        ).toThrow(/TLS is set twice.*WEBINY_PG_SSL_REJECT_UNAUTHORIZED/);
    });

    it("counts sslnegotiation=direct as TLS in the connection string", () => {
        // node-postgres turns TLS on for it, and that replaces the CA from WEBINY_PG_SSL_CA.
        expect(() =>
            readPgConnectionEnv({
                WEBINY_PG_CONNECTION_STRING:
                    "postgres://u:p@db.local:5432/webiny?sslnegotiation=direct",
                WEBINY_PG_SSL: "true"
            })
        ).toThrow(/TLS is set twice/);
    });

    it("takes TLS from either place alone", () => {
        const fromString = readPgConnectionEnv({
            WEBINY_PG_CONNECTION_STRING: "postgres://u:p@db.local:5432/webiny?sslmode=require"
        });
        expect(fromString.connection.ssl).toBeUndefined();

        const fromVars = readPgConnectionEnv({
            WEBINY_PG_CONNECTION_STRING: "postgres://u:p@db.local:5432/webiny",
            WEBINY_PG_SSL: "true"
        });
        expect(fromVars.connection.ssl).toBe(true);
    });

    it("treats empty WEBINY_PG_SSL* variables as unset", () => {
        // Deploy tooling often exports unused variables as empty strings.
        const env = readPgConnectionEnv({
            WEBINY_PG_CONNECTION_STRING: "postgres://u:p@db.local:5432/webiny?sslmode=require",
            WEBINY_PG_SSL: "",
            WEBINY_PG_SSL_CA: "",
            WEBINY_PG_SSL_KEY: "",
            WEBINY_PG_SSL_CERT: "",
            WEBINY_PG_SSL_REJECT_UNAUTHORIZED: ""
        });
        expect(env.connection.ssl).toBeUndefined();
    });

    describe("WEBINY_PG_SCHEMA", () => {
        it("sends the schema as the session's search_path at connect", () => {
            const env = readPgConnectionEnv({ WEBINY_PG_SCHEMA: "webiny_s1" });
            expect(env.connection.options).toBe("-c search_path=webiny_s1");
        });

        it("adds it after WEBINY_PG_OPTIONS", () => {
            const env = readPgConnectionEnv({
                WEBINY_PG_OPTIONS: "-c work_mem=8MB",
                WEBINY_PG_SCHEMA: "webiny"
            });
            expect(env.connection.options).toBe("-c work_mem=8MB -c search_path=webiny");
        });

        it("leaves the connection's options alone when it isn't set", () => {
            expect(readPgConnectionEnv({}).connection.options).toBeUndefined();
            expect(
                readPgConnectionEnv({ WEBINY_PG_SCHEMA: "" }).connection.options
            ).toBeUndefined();
        });

        it.each(["Webiny", "1webiny", "webiny,public", "webiny -c role=postgres", "web iny"])(
            "refuses %j, which isn't a plain lowercase schema name",
            schema => {
                expect(() => readPgConnectionEnv({ WEBINY_PG_SCHEMA: schema })).toThrow(
                    /WEBINY_PG_SCHEMA must be a lowercase Postgres schema name/
                );
            }
        );

        it.each(["WEBINY_PG_SCHEMA", "WEBINY_PG_OPTIONS"])(
            "refuses %s next to a connection string with its own options, which would replace it",
            name => {
                expect(() =>
                    readPgConnectionEnv({
                        WEBINY_PG_CONNECTION_STRING:
                            "postgres://u:p@db.local:5432/webiny?options=-c%20search_path%3Dpublic",
                        [name]: name === "WEBINY_PG_SCHEMA" ? "webiny" : "-c work_mem=8MB"
                    })
                ).toThrow(
                    `Startup options are set twice: in WEBINY_PG_CONNECTION_STRING (options=) and in ${name}.`
                );
            }
        );

        it("lets a connection string carry its own options when neither is set", () => {
            const env = readPgConnectionEnv({
                WEBINY_PG_CONNECTION_STRING:
                    "postgres://u:p@db.local:5432/webiny?options=-c%20work_mem%3D8MB",
                WEBINY_PG_SCHEMA: ""
            });
            expect(env.connection.options).toBeUndefined();
        });
    });
});

describe("PgSchema", () => {
    it("is null when unset or empty", () => {
        expect(PgSchema.parse(undefined)).toBeNull();
        expect(PgSchema.parse("")).toBeNull();
    });

    it("hands its name to the connection as the search_path option", () => {
        const schema = PgSchema.parse("webiny_s1");
        expect(String(schema)).toBe("webiny_s1");
        expect(schema?.toSearchPathOption()).toBe("-c search_path=webiny_s1");
    });
});
