import { PlanetScaleConnectionErrorHandler } from "./abstractions.js";

/*
 * What PlanetScale's PgBouncer (port 6432) sends, verbatim from the PlanetScale spike (Phase 3). All
 * of them are FATAL `08P01` (protocol_violation), the code it also sends for a wrong password, which
 * must fail at once. So they are told apart by their message:
 * - `no more connections allowed (max_client_conn)`: refused at connect, because its client slots
 *   are all taken. Nothing ran, and slots free up as other clients leave.
 * - `server login has been failing, cached error: …`: its own login to the database failed (e.g.
 *   the database had no connection slot free), and it refuses new clients with that error until it
 *   tries again, a few seconds later. Nothing ran.
 * - `server conn crashed?`: the database connection it ran the client's transaction on died (a
 *   restart, a failover, an ended backend), as `ROLLBACK - server conn crashed?` when knex rolls
 *   back after the first error. The transaction is lost, as when a direct connection drops; the
 *   retry checks a lost COMMIT before it runs anything again.
 */
const CLIENT_LIMIT = /no more connections allowed \(max_client_conn\)/i;
const SERVER_LOGIN_FAILING = /server login has been failing/i;
const SERVER_CONN_CRASHED = /server conn crashed\?/i;

/*
 * A refused login, which another attempt would only repeat: a wrong password, through PgBouncer
 * (`SASL authentication failed`) or not, or a role that doesn't exist. PgBouncer also hands one on
 * as the cached error of `server login has been failing`.
 */
const LOGIN_REFUSED = /authentication failed|role "[^"]*" does not exist/i;

const CLIENT_LIMIT_LOG = {
    retrying:
        "PlanetScale's PgBouncer refused a connection: its client limit (max_client_conn) is reached.",
    gaveUp:
        "PlanetScale's PgBouncer kept refusing connections: its client limit (max_client_conn) is reached. " +
        "Every API process or Lambda environment holds its own PgBouncer clients; lower the pool size or the concurrency, or raise the branch's max_client_conn."
};

const messageOf = (error: unknown): string | undefined => {
    if (!error || typeof error !== "object") {
        return undefined;
    }
    const { message } = error as { message?: unknown };
    return typeof message === "string" ? message : undefined;
};

/**
 * PgBouncer's own errors on a PlanetScale connection: its client limit, its failing server login
 * and a crashed server connection are retried; a refused login fails at once, even when PgBouncer
 * hands it on as `server login has been failing`. Anything else is left to Postgres's own rules.
 */
class PgBouncerConnectionErrorHandlerImpl implements PlanetScaleConnectionErrorHandler.Interface {
    public handle(
        context: PlanetScaleConnectionErrorHandler.Context
    ): PlanetScaleConnectionErrorHandler.Decision | undefined {
        const message = messageOf(context.error);
        if (message === undefined) {
            return undefined;
        }
        if (LOGIN_REFUSED.test(message)) {
            return { action: "fail" };
        }
        if (CLIENT_LIMIT.test(message)) {
            return { action: "retry", log: CLIENT_LIMIT_LOG };
        }
        if (SERVER_LOGIN_FAILING.test(message) || SERVER_CONN_CRASHED.test(message)) {
            return { action: "retry" };
        }
        return undefined;
    }
}

export const PgBouncerConnectionErrorHandler =
    PlanetScaleConnectionErrorHandler.createImplementation({
        implementation: PgBouncerConnectionErrorHandlerImpl,
        dependencies: []
    });
