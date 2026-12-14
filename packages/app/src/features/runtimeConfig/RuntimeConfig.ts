import { RuntimeConfig as Abstraction } from "./abstractions.js";

declare global {
    interface Window {
        /* Set by the admin's bootstrap entry, from `config.json`, before the app is imported. */
        __WEBINY_CONFIG__?: Abstraction.Values;
    }
}

export class DefaultRuntimeConfig implements Abstraction.Interface {
    private readonly values: Abstraction.Values;

    /**
     * The values the bootstrap loaded. Empty outside a browser (tests), so every reader falls back
     * to its default.
     */
    static fromWindow(): DefaultRuntimeConfig {
        if (typeof window === "undefined") {
            return new DefaultRuntimeConfig({});
        }

        const values = window.__WEBINY_CONFIG__ ?? {};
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
