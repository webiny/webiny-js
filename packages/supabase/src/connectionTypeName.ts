/*
 * No imports: the project config (`<Infra.Core.Supabase />`) and the API's runtime both read it.
 */

/**
 * The name of Supabase's SQL connection type: what each Supabase storage's
 * `SqlConnectionType/<storage id>` build param holds, and what the API's `SupabaseConnectionType`
 * answers to.
 */
export const SUPABASE_CONNECTION_TYPE = "supabase";
