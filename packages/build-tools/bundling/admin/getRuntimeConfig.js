/*
    Where the admin fetches the config from, where `watch` serves it, and where `build` writes it,
    relative to the admin's root. Same path as `RUNTIME_CONFIG_PATH` in @webiny/app's
    `DefaultRuntimeConfig`.
*/
export const RUNTIME_CONFIG_PATH = "/config.json";

/*
    Same rule as `isAdminEnvVar` in project-standalone's `adminServerRunner.mjs`, which is copied
    into the workspace and can't import this file. Change both together.
*/
const isAdminEnvVar = key => /^REACT_APP_/i.test(key) || /^WEBINY_ADMIN_/i.test(key);

/**
 * The values for `config.json`: every `REACT_APP_*` and `WEBINY_ADMIN_*` env var. The admin reads
 * them when the page loads, through `RuntimeConfig`; none of them are baked into the bundle.
 */
export const getRuntimeConfig = () => {
    const config = {};
    const keys = Object.keys(process.env).sort();
    for (const key of keys) {
        // WEBINY_ADMIN_PORT is the dev server's own port, not something the admin reads.
        if (isAdminEnvVar(key) && key !== "WEBINY_ADMIN_PORT" && process.env[key] !== undefined) {
            config[key] = process.env[key];
        }
    }
    return config;
};
