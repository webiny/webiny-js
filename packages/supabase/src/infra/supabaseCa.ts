import path from "path";

/**
 * Supabase's root CA ("Supabase Root 2021 CA", valid until April 2031), as the Dashboard offers it
 * for download (Database settings, SSL). The pooler's and the database's certificates chain to it.
 * Node.js doesn't trust it, so the api build puts it into the functions' code and they verify the
 * pooler with it (`WEBINY_PG_SSL_CA`).
 */
export const SUPABASE_CA_FILE = "supabase-ca.pem";

/** The certificate as it ships with this package. */
export const SUPABASE_CA_SOURCE = path.join(import.meta.dirname, SUPABASE_CA_FILE);

/** Where it is in every API function: Lambda unpacks `build` and `build-web` into `/var/task`. */
export const LAMBDA_SUPABASE_CA = `/var/task/${SUPABASE_CA_FILE}`;
