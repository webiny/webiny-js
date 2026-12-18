import type { Container } from "@webiny/feature/api";
import { SqlStorageConnection } from "./abstractions.js";
import { resolveSqlConnectionErrorHandlers } from "./resolveSqlConnectionErrorHandlers.js";

export interface AttachSqlConnectionErrorHandlersParams {
    /** The API's root container, where the storages registered their connections. */
    root: Container;
    /**
     * A child of the root with what a request has, the extensions included: the connection types
     * and their handlers are registered by extensions, which the root doesn't have.
     */
    requestContainer: Container;
    /**
     * Why registering a request's services in `requestContainer` failed, if it did. A connection
     * type that then can't be found most likely wasn't registered because of it, so its error says so.
     */
    registrationError?: unknown;
}

/* Connections that have their handlers: running the step again (a second caller) skips them. */
const attached = new WeakSet<SqlStorageConnection.Interface>();

/**
 * Gives every storage connection registered in the root (`SqlStorageConnection`) the error handlers
 * of its connection type (`resolveSqlConnectionErrorHandlers`). Call it once the storages have
 * registered, and before anything queries their databases (a schema setup at start). A storage
 * whose type isn't registered, or whose handlers can't be built, stops the start.
 */
export const attachSqlConnectionErrorHandlers = (
    params: AttachSqlConnectionErrorHandlersParams
): void => {
    const { root, requestContainer, registrationError } = params;
    for (const connection of root.resolveAll(SqlStorageConnection)) {
        if (attached.has(connection)) {
            continue;
        }
        let handlers;
        try {
            handlers = resolveSqlConnectionErrorHandlers(requestContainer, connection.storage);
        } catch (error) {
            if (registrationError === undefined || !(error instanceof Error)) {
                throw error;
            }
            const reason =
                registrationError instanceof Error
                    ? registrationError.message
                    : String(registrationError);
            throw new Error(
                `${error.message} Registering a request's services failed before, at start, which may be why: ${reason}`,
                { cause: error }
            );
        }
        connection.useErrorHandlers(handlers);
        attached.add(connection);
    }
};
