/**
 * Errors that mean the connection to Postgres was lost or the server can't take work right now, as
 * opposed to errors about the statement itself. On these, nothing that wasn't committed was kept,
 * so the work can be run again on a new connection.
 */
const CONNECTION_ERROR_CODES = new Set([
    // Node.js socket and DNS errors.
    "ECONNRESET",
    "ECONNREFUSED",
    "EPIPE",
    "ETIMEDOUT",
    "EHOSTUNREACH",
    "ENOTFOUND",
    "EAI_AGAIN",
    // Postgres class 08: connection exception.
    "08000",
    "08001",
    "08003",
    "08004",
    "08006",
    // Postgres class 57P: the server is shutting down, crashed, or is still starting.
    "57P01",
    "57P02",
    "57P03",
    // read_only_sql_transaction: after a failover, the old writer restarts as a reader, and a stale DNS
    // entry can still point at it for a while.
    "25006"
]);

/**
 * Supavisor, Supabase's connection pooler, refuses a client beyond its client limit at connect, with
 * `XX000` (internal_error, too broad to retry on its own) and this message. Slots free up as other
 * clients leave, so a later connect can get in.
 */
const POOLER_CLIENT_LIMIT_MESSAGE = /\(EMAXCONN\) max client connections reached/i;

/*
 * PgBouncer (PlanetScale's pooler) sends its own errors as FATAL `08P01` (protocol_violation), the
 * code it also sends for a wrong password, which must fail at once. So these are told apart by
 * their message:
 * - `no more connections allowed (max_client_conn)`: refused at connect, because its client slots
 *   are all taken. Nothing ran, and slots free up as other clients leave.
 * - `server login has been failing, cached error: …`: its own login to the database failed (e.g.
 *   the database had no connection slot free), and it refuses new clients with that error until it
 *   tries again, a few seconds later. Nothing ran.
 * - `server conn crashed?`: the database connection it ran the client's transaction on died (a
 *   restart, a failover, an ended backend), as `ROLLBACK - server conn crashed?` when knex rolls
 *   back after the first error. The transaction is lost, as when a direct connection drops.
 */
const PGBOUNCER_CLIENT_LIMIT_MESSAGE = /no more connections allowed \(max_client_conn\)/i;
const PGBOUNCER_CONNECTION_ERROR_MESSAGE = /server login has been failing|server conn crashed\?/i;

/*
 * A refused login, which another attempt would only repeat: a wrong password, through PgBouncer
 * (`SASL authentication failed`) or not, or a role that doesn't exist. PgBouncer can also hand one
 * on as the cached error of `server login has been failing`.
 */
const LOGIN_REFUSED_MESSAGE = /authentication failed|role "[^"]*" does not exist/i;

const CONNECTION_ERROR_MESSAGE =
    /Connection terminated|Client has encountered a connection error|terminating connection|Connection ended unexpectedly|timeout exceeded when trying to connect|the database system is (starting up|shutting down|in recovery)|cannot execute [A-Z ]+ in a read-only transaction/i;

const errorMessage = (error: unknown): string | undefined => {
    if (!error || typeof error !== "object") {
        return undefined;
    }
    const { message } = error as { message?: unknown };
    return typeof message === "string" ? message : undefined;
};

/**
 * The connection pooler refused the connection because all its client slots are taken: Supavisor's
 * `EMAXCONN`, or PgBouncer's `max_client_conn`.
 */
export const isPoolerClientLimitError = (error: unknown): boolean => {
    const message = errorMessage(error);
    return (
        message !== undefined &&
        (POOLER_CLIENT_LIMIT_MESSAGE.test(message) || PGBOUNCER_CLIENT_LIMIT_MESSAGE.test(message))
    );
};

/* PgBouncer lost or couldn't open its database connection, and the login wasn't refused. */
const isPgBouncerConnectionError = (message: string): boolean => {
    return PGBOUNCER_CONNECTION_ERROR_MESSAGE.test(message) && !LOGIN_REFUSED_MESSAGE.test(message);
};

export const isConnectionError = (error: unknown): boolean => {
    if (!error || typeof error !== "object") {
        return false;
    }
    const { code } = error as { code?: unknown };
    if (typeof code === "string" && CONNECTION_ERROR_CODES.has(code)) {
        return true;
    }
    if (isPoolerClientLimitError(error)) {
        return true;
    }
    const message = errorMessage(error);
    if (message === undefined) {
        return false;
    }
    return CONNECTION_ERROR_MESSAGE.test(message) || isPgBouncerConnectionError(message);
};
