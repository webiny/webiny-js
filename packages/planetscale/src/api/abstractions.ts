import { createAbstraction } from "@webiny/feature/api";
import type { SqlConnectionErrorHandler } from "@webiny/api-core-sql";

/**
 * The error handlers of PlanetScale connections, and only of those: a connection of a storage whose
 * connection type is `planetscale` asks these, and no other connection does. Webiny registers one
 * (`PgBouncerConnectionErrorHandler`, for PgBouncer's own errors); a project adds its own with
 * `PlanetScaleConnectionErrorHandler.createImplementation(...)`, registered in the API's root
 * (`<ApiExtension root>`), as it would an event handler.
 */
export const PlanetScaleConnectionErrorHandler =
    createAbstraction<SqlConnectionErrorHandler.Interface>("PlanetScale/ConnectionErrorHandler");

export namespace PlanetScaleConnectionErrorHandler {
    export type Interface = SqlConnectionErrorHandler.Interface;
    export type Context = SqlConnectionErrorHandler.Context;
    export type Decision = SqlConnectionErrorHandler.Decision;
}
