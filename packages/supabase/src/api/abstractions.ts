import { createAbstraction } from "@webiny/feature/api";
import type { SqlConnectionErrorHandler } from "@webiny/api-core-sql";

/**
 * The error handlers of Supabase connections, and only of those: a connection of a storage whose
 * connection type is `supabase` asks these, and no other connection does. Webiny registers one
 * (`SupavisorConnectionErrorHandler`, for Supavisor's client limit); a project adds its own with
 * `SupabaseConnectionErrorHandler.createImplementation(...)`, registered with a plain
 * `<ApiExtension>`, as it would an event handler. Handlers are built once, at start, with no
 * tenant and no identity: a handler may depend only on root services.
 */
export const SupabaseConnectionErrorHandler =
    createAbstraction<SqlConnectionErrorHandler.Interface>("Supabase/ConnectionErrorHandler");

export namespace SupabaseConnectionErrorHandler {
    export type Interface = SqlConnectionErrorHandler.Interface;
    export type Context = SqlConnectionErrorHandler.Context;
    export type Decision = SqlConnectionErrorHandler.Decision;
}
