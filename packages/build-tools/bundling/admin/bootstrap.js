/*
    The admin bundle's entry. It loads `/config.json` and only then imports the project's own entry
    (`apps/admin/src/index.tsx`, aliased as `__webiny_admin_entry__`).

    `config.json` holds the values that differ per environment: the API URL, the Cognito ids, the
    deployment id. Reading them when the page loads rather than baking them into the bundle is what
    lets one build run on any environment. The deploy writes that environment's `config.json` next
    to the bundle; `webiny build` writes one from the build's own env, and `webiny watch` serves one.

    The app reads the values through the `RuntimeConfig` abstraction in @webiny/app, which takes
    them from the global below. The admin's root container is created when its module is imported,
    which is why the file has to be loaded before the import, not inside the app.
*/

// Same name as `RUNTIME_CONFIG_GLOBAL` in @webiny/app, which this file can't import.
const RUNTIME_CONFIG_GLOBAL = "__WEBINY_CONFIG__";
const RUNTIME_CONFIG_PATH = "/config.json";

const loadRuntimeConfig = async () => {
    try {
        // `no-store`: the file changes on every deploy while the URL stays the same.
        const response = await fetch(RUNTIME_CONFIG_PATH, { cache: "no-store" });
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        return await response.json();
    } catch (error) {
        // The app still starts: every value has a default, and the API URL falls back to the
        // page's own origin.
        console.warn(`Could not load ${RUNTIME_CONFIG_PATH}, using defaults.`, error);
        return {};
    }
};

loadRuntimeConfig().then(config => {
    window[RUNTIME_CONFIG_GLOBAL] = config;
    return import("__webiny_admin_entry__");
});
