import type { RuntimeConfig } from "./abstractions.js";

/**
 * The global the bootstrap entry stores the fetched `config.json` in, before it imports the app.
 * Same name as `RUNTIME_CONFIG_GLOBAL` in @webiny/build-tools' admin bootstrap, which can't import
 * this package.
 */
export const RUNTIME_CONFIG_GLOBAL = "__WEBINY_CONFIG__";

/**
 * Reads the loaded `config.json`. Returns an empty object outside a browser (tests) and when the
 * bootstrap could not load the file, so every reader falls back to its default.
 */
export const readRuntimeConfig = (): RuntimeConfig.Values => {
    if (typeof window === "undefined") {
        return {};
    }

    const values = (window as unknown as Record<string, unknown>)[RUNTIME_CONFIG_GLOBAL];
    if (!values || typeof values !== "object") {
        return {};
    }

    return values as RuntimeConfig.Values;
};
