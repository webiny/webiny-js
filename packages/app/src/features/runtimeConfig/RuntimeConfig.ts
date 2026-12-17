import { RuntimeConfig as Abstraction } from "./abstractions.js";

/* Where the admin's `config.json` is served from, next to `index.html`. */
const RUNTIME_CONFIG_PATH = "/config.json";

export class DefaultRuntimeConfig implements Abstraction.Interface {
    private readonly values: Abstraction.Values;

    /**
     * Fetches `config.json`. Rejects when the file can't be loaded or isn't JSON: the app can't
     * know its API URL without it.
     *
     * The default cache mode lets the browser keep the file and revalidate it with its ETag, so a
     * load where nothing changed gets an empty 304 back. The servers send it with `no-cache`.
     */
    static async load(): Promise<DefaultRuntimeConfig> {
        const response = await fetch(RUNTIME_CONFIG_PATH);
        if (!response.ok) {
            throw new Error(`Loading ${RUNTIME_CONFIG_PATH} failed with HTTP ${response.status}.`);
        }

        const values: Abstraction.Values = await response.json();
        return new DefaultRuntimeConfig(values);
    }

    constructor(values: Abstraction.Values) {
        this.values = values;
    }

    public get(key: string): string | undefined {
        const value = this.values[key];
        // An unset env var used to reach the admin as the string "undefined"; treat it as unset.
        if (value === undefined || value === null || value === "" || value === "undefined") {
            return undefined;
        }
        return String(value);
    }

    public getAll(): Abstraction.Values {
        return this.values;
    }
}
