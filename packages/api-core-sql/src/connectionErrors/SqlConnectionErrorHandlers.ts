import type { SqlConnectionErrorHandler } from "./abstractions.js";

/**
 * The error handlers of a storage's connections, and how they decide together. A connection holds
 * this, never the bare list, so every caller gets the same rule: `fail` if any handler says so, else
 * the first `retry`, else no opinion (`undefined`: the database's own rules decide). A handler that
 * throws is skipped: a broken handler must not change the outcome of a query.
 */
export class SqlConnectionErrorHandlers {
    private static readonly NONE = new SqlConnectionErrorHandlers([]);

    /** No handlers: a storage with no connection type. Every error is left to the database's rules. */
    public static none(): SqlConnectionErrorHandlers {
        return SqlConnectionErrorHandlers.NONE;
    }

    public static from(
        handlers: readonly SqlConnectionErrorHandler.Interface[]
    ): SqlConnectionErrorHandlers {
        if (handlers.length === 0) {
            return SqlConnectionErrorHandlers.NONE;
        }
        return new SqlConnectionErrorHandlers([...handlers]);
    }

    private constructor(
        private readonly handlers: readonly SqlConnectionErrorHandler.Interface[]
    ) {}

    /** How many handlers there are. */
    public get size(): number {
        return this.handlers.length;
    }

    public includes(handler: SqlConnectionErrorHandler.Interface): boolean {
        return this.handlers.includes(handler);
    }

    /** What the handlers decide about an error: see the class. */
    public decide(
        context: SqlConnectionErrorHandler.Context
    ): SqlConnectionErrorHandler.Decision | undefined {
        let retry: SqlConnectionErrorHandler.Decision | undefined;
        for (const handler of this.handlers) {
            let decision: SqlConnectionErrorHandler.Decision | undefined;
            try {
                decision = handler.handle(context);
            } catch {
                continue;
            }
            if (decision?.action === "fail") {
                return decision;
            }
            if (decision?.action === "retry" && !retry) {
                retry = decision;
            }
        }
        return retry;
    }
}
