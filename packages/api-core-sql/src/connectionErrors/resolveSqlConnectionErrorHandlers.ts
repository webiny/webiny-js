import type { Container } from "@webiny/feature/api";
import { BuildParam } from "@webiny/api-core/features/buildParams/index.js";
import { SqlConnectionType } from "./abstractions.js";
import { SqlConnectionErrorHandlers } from "./SqlConnectionErrorHandlers.js";
import { SqlConnectionTypeBuildParam } from "./SqlConnectionTypeBuildParam.js";

/**
 * A connection type's error handlers could not be built. They are built once, at start, in a
 * container that has a request's services but no tenant and no identity, so a handler may depend
 * only on services that need neither.
 */
export class SqlConnectionErrorHandlersBuildError extends Error {
    public constructor(storage: string, typeName: string, cause: unknown) {
        const reason = cause instanceof Error ? cause.message : String(cause);
        super(
            [
                `Could not build the error handlers of storage "${storage}"'s SQL connection type "${typeName}".`,
                `Connection error handlers are built once per process, at start, in a container that has a`,
                `request's services but no tenant and no identity: a handler may depend only on root services.`,
                reason
            ].join(" "),
            { cause }
        );
        this.name = "SqlConnectionErrorHandlersBuildError";
    }
}

/**
 * The error handlers of a storage's connections, as events find theirs: the storage's build param
 * names its connection type, the type returns its own handler abstraction, and only that
 * abstraction's handlers are resolved. A storage with no type has none: only the database's own
 * rules decide. A type name no registered `SqlConnectionType` has, or two types sharing a name, is a
 * configuration error: it throws, naming the storage and the type, so the API stops at start rather
 * than silently not retrying. A handler that can't be built there throws
 * `SqlConnectionErrorHandlersBuildError`.
 *
 * `container` is one with a request's registration, the extensions included: the types and handlers
 * come from extensions (see `attachSqlConnectionErrorHandlers`). The build param is read from the
 * registered params directly, so a container without the build params reader (a test's) reads none.
 */
export const resolveSqlConnectionErrorHandlers = (
    container: Container,
    storageId: string
): SqlConnectionErrorHandlers => {
    const buildParam = SqlConnectionTypeBuildParam.forStorage(storageId);
    const typeName = buildParam.readTypeName(container.resolveAll(BuildParam));
    if (typeName === null) {
        return SqlConnectionErrorHandlers.none();
    }
    const types = container.resolveAll(SqlConnectionType).filter(type => type.name === typeName);
    if (types.length === 0) {
        throw new Error(
            `Storage "${storageId}" uses the SQL connection type "${typeName}" (build param "${buildParam}"), but no connection type of that name is registered. The API extension that adds the storage registers it: check that it is in webiny.config and the API was built with it.`
        );
    }
    if (types.length > 1) {
        throw new Error(
            `Storage "${storageId}" uses the SQL connection type "${typeName}", which is registered ${types.length} times. A connection type's name must be unique.`
        );
    }
    try {
        return SqlConnectionErrorHandlers.from(
            container.resolveAll(types[0].getErrorHandlerAbstraction())
        );
    } catch (error) {
        throw new SqlConnectionErrorHandlersBuildError(storageId, typeName, error);
    }
};
