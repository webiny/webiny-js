import type { Container } from "@webiny/feature/api";
import { BuildParam } from "@webiny/api-core/features/buildParams/index.js";
import { SqlConnectionType } from "./abstractions.js";
import { SqlConnectionErrorHandlers } from "./SqlConnectionErrorHandlers.js";
import { SqlConnectionTypeBuildParam } from "./SqlConnectionTypeBuildParam.js";

/**
 * The error handlers of a storage's connections, as events find theirs: the storage's build param
 * names its connection type, the type returns its own handler abstraction, and only that
 * abstraction's handlers are resolved. A storage with no type has none: only the database's own
 * rules decide. A type name no registered `SqlConnectionType` has, or two types sharing a name, is a
 * configuration error: it throws, naming the storage and the type, so the API stops at start rather
 * than silently not retrying.
 *
 * The build param is read from the registered params directly, so a container without the build
 * params reader (a test's) reads none. Resolve them in the root container, after the root extensions
 * (where types and handlers are registered) and before the storage's connections are used.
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
            `Storage "${storageId}" uses the SQL connection type "${typeName}" (build param "${buildParam}"), but no connection type of that name is registered. The extension that adds the storage registers it in the API's root (<ApiExtension root>): check that it is in webiny.config and the API was built with it.`
        );
    }
    if (types.length > 1) {
        throw new Error(
            `Storage "${storageId}" uses the SQL connection type "${typeName}", which is registered ${types.length} times. A connection type's name must be unique.`
        );
    }
    return SqlConnectionErrorHandlers.from(
        container.resolveAll(types[0].getErrorHandlerAbstraction())
    );
};
