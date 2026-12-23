import { createAbstraction } from "@webiny/feature/api";
import type { SqlConnectionErrorHandlers } from "./SqlConnectionErrorHandlers.js";

/** What a connection's retry was doing when the error came. */
export type SqlConnectionOperation =
    /** A read outside a transaction. */
    | "query"
    /** A transaction: its statements, or its COMMIT. */
    | "transaction";

export interface ISqlConnectionErrorContext {
    /** The error the connection's driver threw. */
    readonly error: unknown;
    readonly operation: SqlConnectionOperation;
    /** Retries of this operation so far (0 on its first failure). */
    readonly attempt: number;
    /** The id of the storage whose connection failed (`default` for the default storage). */
    readonly storage: string;
}

/** Log lines for an error a handler retries, so it isn't mistaken for a database error. */
export interface ISqlConnectionErrorLog {
    /** Logged as a warning on each retry, followed by the wait. */
    retrying?: string;
    /** Logged as an error when retries run out. */
    gaveUp?: string;
}

export type SqlConnectionErrorDecision =
    /**
     * The connection was lost or refused, and nothing that wasn't committed was kept: run the
     * operation again. `delayMs` replaces the retry's own wait for this attempt.
     */
    | { action: "retry"; delayMs?: number; log?: ISqlConnectionErrorLog }
    /** Never retry this error, whatever another handler or the database's own rules say. */
    | { action: "fail" };

/**
 * Decides about an error a connection threw. It answers `retry`, `fail`, or nothing (`undefined`:
 * no opinion, the database's own rules decide). A connection asks every handler of its type; `fail`
 * beats `retry`, and a handler that throws is ignored.
 */
export interface ISqlConnectionErrorHandler {
    handle(context: ISqlConnectionErrorContext): SqlConnectionErrorDecision | undefined;
}

/**
 * The contract every connection error handler implements, the way `IEventHandler` is every event
 * handler's. It is never resolved on its own: each connection type names its own abstraction of it
 * (`SqlConnectionType.getErrorHandlerAbstraction()`), and a connection resolves only that one.
 */
export namespace SqlConnectionErrorHandler {
    export type Interface = ISqlConnectionErrorHandler;
    export type Context = ISqlConnectionErrorContext;
    export type Decision = SqlConnectionErrorDecision;
    export type Log = ISqlConnectionErrorLog;
    export type Operation = SqlConnectionOperation;
}

/** The abstraction a connection type's handlers are registered under. */
export type SqlConnectionErrorHandlerAbstraction = ReturnType<
    typeof createAbstraction<ISqlConnectionErrorHandler>
>;

export interface ISqlConnectionType {
    /** The name a storage's `SqlConnectionType/<storage id>` build param holds. */
    readonly name: string;
    /** The abstraction this type's error handlers are registered under, and the only one it asks. */
    getErrorHandlerAbstraction(): SqlConnectionErrorHandlerAbstraction;
}

/**
 * A kind of SQL connection, registered by the extension that brings it: "storages whose build
 * param names me are mine". It is the counterpart of `DomainEvent.getHandlerAbstraction()`: a
 * storage's connection asks only the handlers of the abstraction its type returns, never a list
 * every connection shares. Registered with a plain API extension, like an event handler: the root
 * reads it, at start, from a container with a request's registration
 * (`attachSqlConnectionErrorHandlers`).
 */
export const SqlConnectionType = createAbstraction<ISqlConnectionType>("Db/Sql/SqlConnectionType");

export namespace SqlConnectionType {
    export type Interface = ISqlConnectionType;
}

export interface ISqlStorageConnection {
    /** The id of the storage the connection belongs to (`default` for the default storage). */
    readonly storage: string;
    /**
     * Receives the error handlers of the storage's connection type, once, at start. The storage
     * gives them to its connection and to the connections its schema setup opens.
     */
    useErrorHandlers(handlers: SqlConnectionErrorHandlers): void;
}

/**
 * A storage's connection, as the storage registers it in the root: what takes its connection type's
 * error handlers. The storage registers it when it registers, and gets the handlers later, in one
 * step at start (`attachSqlConnectionErrorHandlers`), because the handlers come from extensions,
 * which the root doesn't have.
 */
export const SqlStorageConnection = createAbstraction<ISqlStorageConnection>(
    "Db/Sql/SqlStorageConnection"
);

export namespace SqlStorageConnection {
    export type Interface = ISqlStorageConnection;
}
