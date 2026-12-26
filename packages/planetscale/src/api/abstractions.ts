import { createAbstraction } from "@webiny/feature/api";
import type { SqlConnectionErrorHandler } from "@webiny/api-core-sql";

/**
 * The error handlers of PlanetScale connections, and only of those: a connection of a storage whose
 * connection type is `planetscale` asks these, and no other connection does. Webiny registers one
 * (`PgBouncerConnectionErrorHandler`, for PgBouncer's own errors); a project adds its own with
 * `PlanetScaleConnectionErrorHandler.createImplementation(...)`, registered with a plain
 * `<ApiExtension>`, as it would an event handler. Handlers are built once, at start, with no
 * tenant and no identity: a handler may depend only on root services.
 */
export const PlanetScaleConnectionErrorHandler =
    createAbstraction<SqlConnectionErrorHandler.Interface>("PlanetScale/ConnectionErrorHandler");

export namespace PlanetScaleConnectionErrorHandler {
    export type Interface = SqlConnectionErrorHandler.Interface;
    export type Context = SqlConnectionErrorHandler.Context;
    export type Decision = SqlConnectionErrorHandler.Decision;
}
