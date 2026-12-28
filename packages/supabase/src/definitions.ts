import type { ExtensionDefinitionModel } from "@webiny/project/extensions/index.js";
import { Supabase } from "./Supabase.js";
import { TenantStorageSupabase } from "./TenantStorageSupabase.js";

/*
 * Registers `<Infra.Core.Supabase />` and `<Infra.Core.TenantStorage.Supabase>` with the project
 * SDK, which only knows the definitions it is given. Without this, the SDK skips the extension when
 * it reads the config, so the deploy's own Pulumi and checks find no Supabase settings and connect
 * the functions to nothing.
 */
export default [
    Supabase.def,
    TenantStorageSupabase.def
] as unknown as ExtensionDefinitionModel<any>[];
