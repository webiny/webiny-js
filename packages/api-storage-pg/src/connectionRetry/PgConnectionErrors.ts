import type { Knex } from "knex";
import type { SqlConnectionErrorHandler } from "@webiny/api-core-sql";
import { isPgConnectionError } from "./isPgConnectionError.js";
import { getPgConnectionErrorHandlers } from "./pgConnectionErrorHandlers.js";

/*
 * What an error means for a connection. The connection type's handlers are read on each error,
 * because the connection gets them after it opens.
 */
export class PgConnectionErrors {
    private constructor(private readonly knex: Knex) {}

    static of(knex: Knex): PgConnectionErrors {
        return new PgConnectionErrors(knex);
    }

    // What to do with the failed operation: the handlers decide first, then Postgres's own rules.
    decide(
        error: unknown,
        operation: SqlConnectionErrorHandler.Operation,
        attempt: number
    ): SqlConnectionErrorHandler.Decision | undefined {
        const decision = this.askHandlers(error, operation, attempt);
        if (decision) {
            return decision;
        }
        return isPgConnectionError(error) ? { action: "retry" } : undefined;
    }

    // A handler's `fail` stops a retry, but the connection Postgres ended is lost all the same.
    isLost(error: unknown, operation: SqlConnectionErrorHandler.Operation): boolean {
        if (isPgConnectionError(error)) {
            return true;
        }
        const decision = this.askHandlers(error, operation, 0);
        return decision?.action === "retry";
    }

    private askHandlers(
        error: unknown,
        operation: SqlConnectionErrorHandler.Operation,
        attempt: number
    ): SqlConnectionErrorHandler.Decision | undefined {
        const errorHandlers = getPgConnectionErrorHandlers(this.knex);
        if (!errorHandlers) {
            return undefined;
        }
        const { handlers, storage } = errorHandlers;
        return handlers.decide({ error, operation, attempt, storage });
    }
}
