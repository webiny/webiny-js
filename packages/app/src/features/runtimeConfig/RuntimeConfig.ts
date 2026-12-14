import { RuntimeConfig as Abstraction } from "./abstractions.js";

export class DefaultRuntimeConfig implements Abstraction.Interface {
    private readonly values: Abstraction.Values;

    constructor(values: Abstraction.Values) {
        this.values = values;
    }

    public get(key: string): string | undefined {
        const value = this.values[key];
        // An unset env var used to be baked in as the string "undefined"; treat it as unset.
        if (value === undefined || value === null || value === "" || value === "undefined") {
            return undefined;
        }
        return String(value);
    }

    public getAll(): Abstraction.Values {
        return this.values;
    }
}
