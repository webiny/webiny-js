import { PGLITE_CONNECTION } from "../deploy/getStandaloneDbDriver.js";

// Settings that would send the api to another database even with PGlite's host and port set.
const CONNECTION_OVERRIDES = [
    "WEBINY_PG_CONNECTION_STRING",
    "WEBINY_PG_SSL",
    "WEBINY_PG_SSL_REJECT_UNAUTHORIZED",
    "WEBINY_PG_SSL_CA",
    "WEBINY_PG_SSL_KEY",
    "WEBINY_PG_SSL_CERT"
];

/*
 * Points the api at the default PGlite. It overwrites `WEBINY_PG_*` values that are already set:
 * `EnvVar` never overwrites, so a value from `.env`, e.g. a deployed server's host, would otherwise
 * win and send `webiny watch` to that server while PGlite runs unused.
 */
export const applyPgliteConnection = (port: number, env: NodeJS.ProcessEnv = process.env) => {
    Object.assign(env, PGLITE_CONNECTION, { WEBINY_PG_PORT: String(port) });
    for (const name of CONNECTION_OVERRIDES) {
        delete env[name];
    }
};
