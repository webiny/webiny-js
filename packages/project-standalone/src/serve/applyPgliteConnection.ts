import { PGLITE_CONNECTION } from "@webiny/project-extensions-standalone/extensions/index.js";

// `WEBINY_PGLITE_*` settings don't start with it, so they are kept.
const PG_SETTING_PREFIX = "WEBINY_PG_";

/*
 * Points the api at the default PGlite. `EnvVar` never overwrites, so any `WEBINY_PG_*` value from
 * `.env`, e.g. a deployed server's host or its schema setup connection, would otherwise send
 * `webiny watch` to that server while PGlite runs unused. Every one of them is cleared first.
 */
export const applyPgliteConnection = (port: number, env: NodeJS.ProcessEnv = process.env) => {
    for (const name of Object.keys(env)) {
        if (name.startsWith(PG_SETTING_PREFIX)) {
            delete env[name];
        }
    }

    const portSetting = String(port);
    Object.assign(env, PGLITE_CONNECTION);
    env.WEBINY_PG_PORT = portSetting;
};
