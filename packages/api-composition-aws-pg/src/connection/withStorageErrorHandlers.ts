import type { Knex } from "knex";
import { getPgConnectionErrorHandlers, setPgConnectionErrorHandlers } from "@webiny/api-storage-pg";

/**
 * Opens a connection of a storage with the error handlers its API connection got when the storage
 * registered (`createPgStorage`): the schema setup's connection, and the one it waits on, belong to
 * the same storage, so they have the same connection type. Without handlers on the storage's
 * connection, the connection opens as it is.
 */
export const withStorageErrorHandlers = (storageKnex: Knex, open: () => Knex): (() => Knex) => {
    return () => {
        const knex = open();
        const errorHandlers = getPgConnectionErrorHandlers(storageKnex);
        return errorHandlers ? setPgConnectionErrorHandlers(knex, errorHandlers) : knex;
    };
};
