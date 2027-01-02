import type { Knex } from "knex";
import { PgConnectionErrors } from "@webiny/api-storage-pg";

interface PooledConnection {
    __knexUid: string;
}

interface FailedQuery extends PooledConnection {
    __knexTxId?: string;
}

/*
 * Knex drops a connection from its pool when the socket reports that it closed. On Workers that
 * report can be missing after the database, or a pooler in front of it, ends a connection. The pool
 * would then hand the connection out again, and the next query on it would wait forever.
 */
export class LostConnections {
    private readonly lost = new Set<string>();

    static keepOutOfPool(knex: Knex): Knex {
        const connections = new LostConnections();
        const errors = PgConnectionErrors.of(knex);
        knex.on("query-error", (error: unknown, query: FailedQuery) => {
            const operation = query.__knexTxId ? "transaction" : "query";
            if (errors.isLost(error, operation)) {
                connections.lost.add(query.__knexUid);
            }
        });
        // The pool destroys a connection that isn't valid, so each one is asked about once more.
        knex.client.validateConnection = (connection: PooledConnection): boolean => {
            return !connections.lost.delete(connection.__knexUid);
        };
        return knex;
    }
}
