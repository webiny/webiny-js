/*
    Where the admin fetches the config from, where `watch` serves it, and where `build` writes it,
    relative to the admin's root. Same path as `RUNTIME_CONFIG_PATH` in @webiny/app's
    `DefaultRuntimeConfig`.
*/
export const RUNTIME_CONFIG_PATH = "/config.json";

/*
    Env vars that match the admin prefixes but are not for the admin. They stay out of
    `config.json` and out of the bundle.
*/
const IGNORED_ENV_VARS = [
    // The dev server's own port, read by `watch` and the standalone dev proxy.
    "WEBINY_ADMIN_PORT"
];

const isAdminEnvVar = key => /^REACT_APP_/i.test(key) || /^WEBINY_ADMIN_/i.test(key);

/**
 * The values for `config.json`: every `REACT_APP_*` and `WEBINY_ADMIN_*` env var. The admin reads
 * them when the page loads, through `RuntimeConfig`. The same values are also baked into the
 * bundle as `process.env.*`, for project code that reads them there.
 */
export const getRuntimeConfig = () => {
    const config = {};
    const keys = Object.keys(process.env).sort();
    for (const key of keys) {
        if (IGNORED_ENV_VARS.includes(key)) {
            continue;
        }
        if (isAdminEnvVar(key) && process.env[key] !== undefined) {
            config[key] = process.env[key];
        }
    }
    return config;
};
