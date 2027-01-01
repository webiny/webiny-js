import type { Knex } from "knex";
import { isPgConnectionError } from "@webiny/api-storage-pg";

interface FailedQuery {
    __knexUid: string;
}

/*
 * Knex drops a connection from its pool when the socket reports that it closed. On Workers that
 * report can be missing after Postgres ends a connection. The pool would then hand the connection
 * out again, and the next query on it would wait forever.
 */
export class LostConnections {
    static keepOutOfPool(knex: Knex): Knex {
        const lost = new Set<string>();
        knex.on("query-error", (error: unknown, query: FailedQuery) => {
            if (isPgConnectionError(error)) {
                lost.add(query.__knexUid);
            }
        });
        // The pool destroys a connection that isn't valid, so each one is asked about once more.
        knex.client.validateConnection = (connection: FailedQuery): boolean => {
            return !lost.delete(connection.__knexUid);
        };
        return knex;
    }
}
