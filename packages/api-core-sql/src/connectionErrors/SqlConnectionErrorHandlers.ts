import type { Container } from "@webiny/feature/api";
import { BuildParams } from "@webiny/api-core/features/buildParams/index.js";
import { SqlConnectionType, type SqlConnectionErrorHandler } from "./abstractions.js";
import { SqlConnectionErrorHandlersBuildError } from "./SqlConnectionErrorHandlersBuildError.js";
import { SqlConnectionTypeBuildParam } from "./SqlConnectionTypeBuildParam.js";
import { SqlConnectionTypes } from "./SqlConnectionTypes.js";

/**
 * The error handlers of a storage's connections, and how they decide together. A connection holds
 * this, never the bare list, so every caller gets the same rule: `fail` if any handler says so, else
 * the first `retry`, else no opinion (`undefined`: the database's own rules decide). A handler that
 * throws is skipped: a broken handler must not change the outcome of a query.
 */
export class SqlConnectionErrorHandlers {
    private static readonly NONE = new SqlConnectionErrorHandlers([]);

    /**
     * A storage's handlers, as events find theirs: the storage's build param names its connection
     * type, the type returns its own handler abstraction, and only that abstraction's handlers are
     * resolved. A storage with no type has none: only the database's own rules decide. A type name
     * no registered `SqlConnectionType` has, or one two types share, throws (`SqlConnectionTypes`),
     * so the API stops at start rather than silently not retrying. A handler that can't be built
     * throws `SqlConnectionErrorHandlersBuildError`.
     *
     * `container` is one with a request's registration, the extensions included: the types and
     * handlers come from extensions (see `attachSqlConnectionErrorHandlers`). This is the one place
     * they, and `BuildParams`, are resolved by hand rather than injected: it runs once per process,
     * at start, before any request scope exists, and which handler abstraction to resolve is only
     * known once the build param has named the type.
     */
    public static forStorage(container: Container, storageId: string): SqlConnectionErrorHandlers {
        const buildParam = SqlConnectionTypeBuildParam.forStorage(storageId);
        const typeName = buildParam.readTypeName(container.resolve(BuildParams));
        if (typeName === null) {
            return SqlConnectionErrorHandlers.none();
        }
        const type = SqlConnectionTypes.from(container.resolveAll(SqlConnectionType)).named(
            typeName,
            buildParam
        );
        try {
            return SqlConnectionErrorHandlers.from(
                container.resolveAll(type.getErrorHandlerAbstraction())
            );
        } catch (error) {
            throw new SqlConnectionErrorHandlersBuildError(storageId, typeName, error);
        }
    }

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
