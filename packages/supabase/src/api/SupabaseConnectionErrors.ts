import { createFeature } from "@webiny/feature/api";
import { SqlConnectionType } from "@webiny/api-core-sql";
import { SUPABASE_CONNECTION_TYPE } from "~/connectionTypeName.js";
import { SupabaseConnectionErrorHandler } from "./abstractions.js";
import { SupavisorConnectionErrorHandler } from "./SupavisorConnectionErrorHandler.js";

/** The `supabase` connection type: its connections ask `SupabaseConnectionErrorHandler`. */
const supabaseConnectionType: SqlConnectionType.Interface = {
    name: SUPABASE_CONNECTION_TYPE,
    getErrorHandlerAbstraction: () => SupabaseConnectionErrorHandler
};

/**
 * The API's root extension `<Infra.Supabase />` and `<Infra.TenantStorage.Supabase>` add
 * (`<ApiExtension root>`), once however many Supabase storages a project has: the `supabase`
 * connection type, and Webiny's handler of Supavisor's client limit. Each Supabase storage names
 * the type in its `SqlConnectionType/<storage id>` build param.
 */
export const SupabaseConnectionErrors = createFeature({
    name: "SupabaseConnectionErrors",
    register(container) {
        container.registerInstance(SqlConnectionType, supabaseConnectionType);
        container.register(SupavisorConnectionErrorHandler);
    }
});
