import type { Knex } from "knex";
import type { SqlConnectionErrorHandlers } from "@webiny/api-core-sql";

const ERROR_HANDLERS = Symbol.for("webiny.pgConnectionErrorHandlers");

/** The error handlers a connection asks first, and the storage they are asked for. */
export interface IPgConnectionErrorHandlers {
    /** The storage's id, which each handler is told (`default` for the default storage). */
    storage: string;
    handlers: SqlConnectionErrorHandlers;
}

type ErrorHandlersTarget = Knex & {
    [ERROR_HANDLERS]?: IPgConnectionErrorHandlers;
};

/**
 * Gives a connection the error handlers of its storage, which its retry asks before Postgres's own
 * rules (see `withPgConnectionRetry`). The storage's connection gets them at start, from its
 * connection type (`attachSqlConnectionErrorHandlers`), and its schema setup's connections get the
 * same when they open. Until then it has none, and only Postgres's rules decide. Setting
 * them again replaces them. A connection without the retry ignores them.
 */
export const setPgConnectionErrorHandlers = (
    knex: Knex,
    errorHandlers: IPgConnectionErrorHandlers
): Knex => {
    (knex as ErrorHandlersTarget)[ERROR_HANDLERS] = errorHandlers;
    return knex;
};

/** The error handlers a connection has, if any. */
export const getPgConnectionErrorHandlers = (
    knex: Knex
): IPgConnectionErrorHandlers | undefined => {
    return (knex as ErrorHandlersTarget)[ERROR_HANDLERS];
};
