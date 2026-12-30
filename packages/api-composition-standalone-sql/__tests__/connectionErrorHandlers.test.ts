import { describe, expect, it, vi } from "vitest";
import type { Knex } from "knex";
import { createAbstraction, createFeature } from "@webiny/feature/api";
import { createRegisterBuildParamPlugin, createRegisterExtensionPlugin } from "@webiny/handler";
import { BuildParam } from "@webiny/api-core/features/buildParams/abstractions.js";
import {
    type SqlConnectionErrorHandler,
    SqlConnectionType,
    SqlConnectionTypeBuildParam
} from "@webiny/api-core-sql";
import {
    createPgStorage,
    getPgConnectionErrorHandlers,
    withPgConnectionRetry
} from "@webiny/api-storage-pg";
import { acoPg, createPgServer, headlessCmsPg } from "./createPgServer.js";

/**
 * In standalone, the server sets every storage's schema up at start, so its storages' connections
 * get their connection type's error handlers before that: right after the storages register, from
 * the root's throwaway container with a request's registration, where plain API extensions
 * registered the type and its handlers. A connection error during the schema setup at start goes
 * to them.
 *
 * A made-up provider stands in for PlanetScale's or Supabase's package: its connection type and
 * handler come from a plain extension, and its storage names the type in its build param, as
 * `extensions.ts` has them.
 */

const AcmeConnectionErrorHandler = createAbstraction<SqlConnectionErrorHandler.Interface>(
    "Test/AcmeConnectionErrorHandler"
);

/* What only the acme pooler sends: Postgres's own rules don't retry it. */
const POOLER_FULL = { code: "XX000", message: "acme pooler: no client slot free" };

const asked: SqlConnectionErrorHandler.Context[] = [];

class AcmePoolerHandler implements SqlConnectionErrorHandler.Interface {
    public handle(context: SqlConnectionErrorHandler.Context) {
        asked.push(context);
        const message = (context.error as { message?: string }).message ?? "";
        // Knex puts the statement in front of the server's message.
        return message.includes("acme pooler:")
            ? { action: "retry" as const, delayMs: 10 }
            : undefined;
    }
}

const AcmeConnectionErrors = createFeature({
    name: "AcmeConnectionErrors",
    register(container) {
        container.registerInstance(SqlConnectionType, {
            name: "acme",
            getErrorHandlerAbstraction: () => AcmeConnectionErrorHandler
        });
        container.register(
            AcmeConnectionErrorHandler.createImplementation({
                implementation: AcmePoolerHandler,
                dependencies: []
            })
        );
    }
});

class AcmeConnectionTypeParam implements BuildParam.Interface {
    key = SqlConnectionTypeBuildParam.forStorage().key;
    value = "acme";
}

/* As `extensions.ts` lists them: the storage's build param, and the provider's plain extension. */
const acmeProvider = [
    createRegisterBuildParamPlugin(ctx => {
        ctx.container.register(
            BuildParam.createImplementation({
                implementation: AcmeConnectionTypeParam,
                dependencies: []
            })
        );
    }),
    createRegisterExtensionPlugin(ctx => {
        AcmeConnectionErrors.register(ctx.container);
    })
];

type PgConnection = {
    query: (config: string | { text?: string } | undefined, ...rest: unknown[]) => unknown;
};
type PgClient = { acquireConnection: () => Promise<PgConnection> };

describe("api-composition-standalone-sql: connection error handlers", () => {
    it("are on the storage's connection before the schema setup at start, which retries through them", async () => {
        asked.length = 0;
        let storageKnex: Knex | undefined;
        let handlersAtFirstStatement: unknown = "no statement ran";
        let failed = false;
        let lockStatements = 0;
        let started = false;

        /*
         * The server fakes its timers while it starts, so the retry's wait would never end: move the
         * fake clock on, by the handler's wait, only between the failure and the retry.
         */
        const moveClockToTheRetry = (async () => {
            while (!started) {
                await new Promise(resolve => setImmediate(resolve));
                if (failed && lockStatements < 2 && vi.isFakeTimers()) {
                    vi.advanceTimersByTime(10);
                }
            }
        })();

        const server = await createPgServer({
            extensions: [headlessCmsPg, acoPg, ...acmeProvider],
            createStorage: knex => {
                storageKnex = withPgConnectionRetry(knex, { maxRetryMs: 3_000 });
                /*
                 * The schema setup at start is the first thing that queries the database: its first
                 * statement fails on the database connection as the acme pooler fails it, once.
                 */
                const client = knex.client as unknown as PgClient;
                const acquire = client.acquireConnection;
                client.acquireConnection = async function (this: PgClient) {
                    if (handlersAtFirstStatement === "no statement ran") {
                        handlersAtFirstStatement = getPgConnectionErrorHandlers(knex);
                    }
                    const connection = await acquire.call(this);
                    const query = connection.query;
                    connection.query = function (this: PgConnection, config, ...rest) {
                        const sql = typeof config === "string" ? config : config?.text;
                        if (/pg_advisory_xact_lock/.test(sql ?? "")) {
                            lockStatements++;
                        }
                        if (!failed && /pg_advisory_xact_lock/.test(sql ?? "")) {
                            failed = true;
                            const error = Object.assign(
                                new Error(POOLER_FULL.message),
                                POOLER_FULL
                            );
                            const callback = rest.find(arg => typeof arg === "function");
                            if (callback) {
                                setImmediate(() => (callback as (error: Error) => void)(error));
                                return undefined;
                            }
                            return Promise.reject(error);
                        }
                        return query.call(this, config, ...rest);
                    };
                    return connection;
                };
                return createPgStorage({ knex: storageKnex });
            }
        }).finally(() => {
            started = true;
        });
        await moveClockToTheRetry;

        try {
            // Attached before the first connection was taken.
            const handlers = getPgConnectionErrorHandlers(storageKnex!);
            expect(handlersAtFirstStatement).toBe(handlers);
            expect(handlers?.storage).toBe("default");
            expect(handlers?.handlers.size).toBe(1);

            // The setup's statement failed, the acme handler was asked and said retry, and the
            // setup ran again and completed: the server started and answers.
            expect(failed).toBe(true);
            expect(asked).toEqual([
                expect.objectContaining({
                    error: expect.objectContaining({ code: POOLER_FULL.code }),
                    operation: "transaction",
                    attempt: 0,
                    storage: "default"
                })
            ]);
            const result = await server.graphql("{ __typename }");
            expect(result.statusCode).toBe(200);
        } finally {
            await server.close();
        }
    });
});
