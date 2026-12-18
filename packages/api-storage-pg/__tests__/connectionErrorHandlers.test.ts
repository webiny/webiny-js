import { afterEach, describe, expect, it, vi } from "vitest";
import knexLib from "knex";
import type { Knex } from "knex";
import { Container } from "@webiny/di";
import { createAbstraction } from "@webiny/feature/api";
import { BuildParam } from "@webiny/api-core/features/buildParams/index.js";
import { BuildParamsFeature } from "@webiny/api-core/features/buildParams/feature.js";
import {
    attachSqlConnectionErrorHandlers,
    type SqlConnectionErrorHandler,
    SqlConnectionType,
    SqlConnectionErrorHandlers,
    SqlConnectionTypeBuildParam,
    SqlSchemaSetupRunner
} from "@webiny/api-core-sql";
import {
    createPgStorage,
    createPgTenantStorages,
    TENANT_STORAGES_ENV,
    getPgConnectionErrorHandlers,
    isPgConnectionError,
    setPgConnectionErrorHandlers,
    withPgConnectionRetry
} from "~/index.js";
import type { IPgConnectionRetryEvent } from "~/index.js";
import { FakePgServer, type FakePgServerOptions } from "./helpers/FakePgServer.js";

/*
 * Errors only a connection type's handlers know: a made-up pooler in front of the database, with its
 * own messages, as real poolers have (their handlers live in their providers' packages).
 */
const POOLER_FULL = { code: "XX000", message: "acme pooler: no client slot free" };
const POOLER_LOST = { code: "08P01", message: "acme pooler: server link lost" };
const BAD_PASSWORD = { code: "08P01", message: "acme pooler: password refused" };
/* What Postgres's own rules retry: the server ended the connection. */
const ADMIN_SHUTDOWN = {
    code: "57P01",
    message: "terminating connection due to administrator command"
};

const AcmeHandler = createAbstraction<SqlConnectionErrorHandler.Interface>("Test/AcmeHandler");
const OtherHandler = createAbstraction<SqlConnectionErrorHandler.Interface>("Test/OtherHandler");

const handler = (
    handle: SqlConnectionErrorHandler.Interface["handle"]
): SqlConnectionErrorHandler.Interface => ({ handle });

/* Retries the acme pooler's own errors, and refuses its wrong password. */
const acmeRules = handler(({ error }) => {
    const text = (error as { message?: string }).message ?? "";
    if (/password refused/.test(text)) {
        return { action: "fail" };
    }
    if (/acme pooler/.test(text)) {
        return { action: "retry", delayMs: 10 };
    }
    return undefined;
});

let server: FakePgServer | undefined;
const knexes: Knex[] = [];

afterEach(async () => {
    for (const knex of knexes.splice(0)) {
        await knex.destroy();
    }
    await server?.stop();
    server = undefined;
    vi.restoreAllMocks();
});

const start = async (options: FakePgServerOptions) => {
    server = new FakePgServer(options);
    await server.start();
};

const connect = (events?: IPgConnectionRetryEvent[]): Knex => {
    const knex = knexLib({
        client: "pg",
        // Set, so knex doesn't ask the server with `select version()` first.
        version: "18.0",
        connection: {
            host: "127.0.0.1",
            port: server!.port,
            user: "webiny_app",
            database: "postgres"
        },
        pool: { min: 0, max: 1 }
    });
    knexes.push(knex);
    return withPgConnectionRetry(knex, {
        maxRetryMs: 3_000,
        onEvent: event => events?.push(event)
    });
};

const selectOne = (knex: Knex) => knex.raw<{ rows: { one: string }[] }>("select 1 as one");

describe("a connection's error handlers", () => {
    it("Postgres's own rules don't retry a pooler's errors: they are its type's business", () => {
        expect(isPgConnectionError(POOLER_FULL)).toBe(false);
        expect(isPgConnectionError(POOLER_LOST)).toBe(false);
        expect(isPgConnectionError(ADMIN_SHUTDOWN)).toBe(true);
    });

    it("without handlers, a pooler's error fails at once", async () => {
        await start({ refuseFirst: 1, refusal: POOLER_FULL });
        const events: IPgConnectionRetryEvent[] = [];
        const knex = connect(events);

        await expect(selectOne(knex)).rejects.toMatchObject(POOLER_FULL);
        expect(server!.logins).toBe(1);
        expect(events).toEqual([]);
    });

    it("a handler's retry is retried, with its wait, and the handler is told the storage, operation and attempt", async () => {
        await start({ refuseFirst: 2, refusal: POOLER_FULL });
        const events: IPgConnectionRetryEvent[] = [];
        const contexts: SqlConnectionErrorHandler.Context[] = [];
        const knex = setPgConnectionErrorHandlers(connect(events), {
            storage: "acme-1",
            handlers: SqlConnectionErrorHandlers.from([
                handler(context => {
                    contexts.push(context);
                    return acmeRules.handle(context);
                })
            ])
        });

        const result = await selectOne(knex);

        expect(result.rows).toEqual([{ one: "1" }]);
        expect(server!.logins).toBe(3);
        expect(events.map(event => [event.type, event.delayMs])).toEqual([
            ["retry", 10],
            ["retry", 10]
        ]);
        expect(
            contexts.map(({ storage, operation, attempt }) => [storage, operation, attempt])
        ).toEqual([
            ["acme-1", "query", 0],
            ["acme-1", "query", 1]
        ]);
    });

    it("a handler's retry after a lost server connection runs the read again on a new one", async () => {
        await start({ crashFirst: 1, crash: POOLER_LOST });
        const knex = setPgConnectionErrorHandlers(connect(), {
            storage: "default",
            handlers: SqlConnectionErrorHandlers.from([acmeRules])
        });

        expect((await selectOne(knex)).rows).toEqual([{ one: "1" }]);
        expect(server!.queries).toBe(2);
        expect(server!.logins).toBe(2);
    });

    it("a handler's fail stops at once, also on an error Postgres's rules would retry", async () => {
        await start({ refuseFirst: 1, refusal: ADMIN_SHUTDOWN });
        const events: IPgConnectionRetryEvent[] = [];
        const knex = setPgConnectionErrorHandlers(connect(events), {
            storage: "default",
            handlers: SqlConnectionErrorHandlers.from([handler(() => ({ action: "fail" }))])
        });

        await expect(selectOne(knex)).rejects.toMatchObject({ code: "57P01" });
        expect(server!.logins).toBe(1);
        expect(events).toEqual([]);
    });

    it("fail beats retry, and a handler that throws is skipped", async () => {
        await start({ refuseFirst: 1, refusal: BAD_PASSWORD });
        const events: IPgConnectionRetryEvent[] = [];
        const knex = setPgConnectionErrorHandlers(connect(events), {
            storage: "default",
            handlers: SqlConnectionErrorHandlers.from([
                handler(() => {
                    throw new Error("broken handler");
                }),
                handler(() => ({ action: "retry" })),
                acmeRules
            ])
        });

        await expect(selectOne(knex)).rejects.toMatchObject(BAD_PASSWORD);
        expect(server!.logins).toBe(1);
        expect(events).toEqual([]);
    });

    it("with no opinion from its handlers, Postgres's own rules decide", async () => {
        await start({ refuseFirst: 1, refusal: ADMIN_SHUTDOWN });
        const knex = setPgConnectionErrorHandlers(connect(), {
            storage: "default",
            handlers: SqlConnectionErrorHandlers.from([acmeRules])
        });

        expect((await selectOne(knex)).rows).toEqual([{ one: "1" }]);
        expect(server!.logins).toBe(2);
    });

    it("logs a handler's lines on a retry and when retries run out", async () => {
        await start({ refuseFirst: 100, refusal: POOLER_FULL });
        const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
        const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
        const knex = setPgConnectionErrorHandlers(connect(), {
            storage: "default",
            handlers: SqlConnectionErrorHandlers.from([
                handler(() => ({
                    action: "retry",
                    delayMs: 400,
                    log: {
                        retrying: "The acme pooler is full.",
                        gaveUp: "The acme pooler stayed full."
                    }
                }))
            ])
        });

        await expect(selectOne(knex)).rejects.toMatchObject(POOLER_FULL);
        expect(warn).toHaveBeenCalledWith("The acme pooler is full. Retrying in 400 ms.");
        expect(error).toHaveBeenCalledWith("The acme pooler stayed full.");
    });
});

/*
 * The API at start: its root has the build params, and the connection types and their handlers are
 * registered by extensions, in a child of it with a request's registration. `attach` hands each
 * storage that registered in the root its handlers from there, as the compositions do after the
 * storages register.
 */
const rootWith = (params: { buildParams: Record<string, unknown>; types?: string[] }) => {
    const container = new Container();
    BuildParamsFeature.register(container);
    for (const [key, value] of Object.entries(params.buildParams)) {
        container.registerInstance(BuildParam, { key, value });
    }
    const request = container.createChildContainer();
    const abstractions: Record<string, typeof AcmeHandler> = {
        acme: AcmeHandler,
        other: OtherHandler
    };
    for (const name of params.types ?? []) {
        request.registerInstance(SqlConnectionType, {
            name,
            getErrorHandlerAbstraction: () => abstractions[name]
        });
    }
    const acmeHandler = handler(() => undefined);
    const otherHandler = handler(() => undefined);
    request.registerInstance(AcmeHandler, acmeHandler);
    request.registerInstance(OtherHandler, otherHandler);
    const attach = () => {
        attachSqlConnectionErrorHandlers({ root: container, requestContainer: request });
    };
    return { container, attach, acmeHandler, otherHandler };
};

const unusedKnex = (): Knex => {
    const knex = withPgConnectionRetry(
        knexLib({ client: "pg", version: "18.0", connection: {}, pool: { min: 0, max: 1 } })
    );
    knexes.push(knex);
    return knex;
};

describe("a Postgres storage's connection", () => {
    it("has no handlers when it registers, and gets only those of the connection type its build param names at start", () => {
        const { container, attach, acmeHandler } = rootWith({
            buildParams: { [SqlConnectionTypeBuildParam.forStorage("acme-1").key]: "acme" },
            types: ["acme", "other"]
        });
        const knex = unusedKnex();

        createPgStorage({ id: "acme-1", label: "Acme", knex }).register(container);
        // Until the attach step, only Postgres's own rules decide.
        expect(getPgConnectionErrorHandlers(knex)).toBeUndefined();
        attach();

        expect(getPgConnectionErrorHandlers(knex)).toEqual({
            storage: "acme-1",
            handlers: SqlConnectionErrorHandlers.from([acmeHandler])
        });
    });

    it("of the default storage reads the `default` build param", () => {
        const { container, attach, otherHandler } = rootWith({
            buildParams: { [SqlConnectionTypeBuildParam.forStorage().key]: "other" },
            types: ["acme", "other"]
        });
        const knex = unusedKnex();

        createPgStorage({ knex }).register(container);
        attach();

        expect(SqlConnectionTypeBuildParam.forStorage().key).toBe("SqlConnectionType/default");
        expect(getPgConnectionErrorHandlers(knex)).toEqual({
            storage: "default",
            handlers: SqlConnectionErrorHandlers.from([otherHandler])
        });
    });

    it("of a storage with no type has no handlers", () => {
        const { container, attach } = rootWith({ buildParams: {}, types: ["acme"] });
        const knex = unusedKnex();

        createPgStorage({ knex }).register(container);
        attach();

        expect(getPgConnectionErrorHandlers(knex)?.handlers).toBe(
            SqlConnectionErrorHandlers.none()
        );
    });

    it("stops the API at start when its type isn't registered, naming the storage and the type", () => {
        const { container, attach } = rootWith({
            buildParams: { [SqlConnectionTypeBuildParam.forStorage("ps-s1").key]: "acme" },
            types: ["other"]
        });

        createPgStorage({ id: "ps-s1", label: "S1", knex: unusedKnex() }).register(container);

        expect(attach).toThrow(
            /Storage "ps-s1" uses the SQL connection type "acme".*no connection type of that name/
        );
    });

    it("of a default and an extra storage of two types: each, and each one's schema setup, asks only its own", async () => {
        const { container, attach, acmeHandler, otherHandler } = rootWith({
            buildParams: {
                [SqlConnectionTypeBuildParam.forStorage().key]: "acme",
                [SqlConnectionTypeBuildParam.forStorage("other-1").key]: "other"
            },
            types: ["acme", "other"]
        });
        // Every connection a storage opens, by what it is for.
        const opened = new Map<string, Knex>();
        // Without the retry, on a port nothing listens on: a setup that opens one fails at once.
        const open = (name: string) => {
            const knex = knexLib({
                client: "pg",
                version: "18.0",
                connection: { host: "127.0.0.1", port: 1, user: "nobody", database: "postgres" },
                pool: { min: 0, max: 1 }
            });
            knexes.push(knex);
            opened.set(name, knex);
            return knex;
        };

        const storage = createPgStorage({
            knex: open("default"),
            setupKnex: () => open("default setup")
        });
        const [extra] = createPgTenantStorages({
            ids: ["other-1"],
            env: {
                [TENANT_STORAGES_ENV]: JSON.stringify([
                    {
                        id: "other-1",
                        label: "Other 1",
                        type: "postgres",
                        connection: {
                            WEBINY_PG_HOST: "127.0.0.1",
                            WEBINY_PG_SETUP_USER: "owner"
                        }
                    }
                ])
            },
            connect: connection =>
                open(connection.WEBINY_PG_USER === "owner" ? "other-1 setup" : "other-1")
        });
        storage.register(container);
        extra.register(container);
        attach();

        // Each setup opens its own connection, which nothing answers.
        for (const runner of container.resolveAll(SqlSchemaSetupRunner)) {
            await expect(
                runner.run({ request: {} as SqlSchemaSetupRunner.RunParams["request"] })
            ).rejects.toThrow();
        }

        const ACME = {
            storage: "default",
            handlers: SqlConnectionErrorHandlers.from([acmeHandler])
        };
        const OTHER = {
            storage: "other-1",
            handlers: SqlConnectionErrorHandlers.from([otherHandler])
        };
        expect(getPgConnectionErrorHandlers(opened.get("default")!)).toEqual(ACME);
        expect(getPgConnectionErrorHandlers(opened.get("default setup")!)).toEqual(ACME);
        expect(getPgConnectionErrorHandlers(opened.get("other-1")!)).toEqual(OTHER);
        expect(getPgConnectionErrorHandlers(opened.get("other-1 setup")!)).toEqual(OTHER);
    });
});
