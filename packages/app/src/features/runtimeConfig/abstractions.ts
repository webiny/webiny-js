import { Abstraction } from "@webiny/di";

/**
 * The values in the app's `config.json`, keyed by env var name (`WEBINY_ADMIN_API_URL`, ...).
 *
 * The file is read when the page loads, not when the bundle is built. One build can then run on
 * any environment: the deploy writes that environment's `config.json` next to the bundle.
 */
type Values = Record<string, string>;

export interface IRuntimeConfig {
    get(key: string): string | undefined;
    getAll(): Values;
}

export const RuntimeConfig = new Abstraction<IRuntimeConfig>("RuntimeConfig");

export namespace RuntimeConfig {
    export type Interface = IRuntimeConfig;
    export type Values = Record<string, string>;
}
