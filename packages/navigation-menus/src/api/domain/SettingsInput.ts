import type { NavigationSettingsValues } from "./settings.js";

/** Settings values as a user sends them: a value of `null` means "remove this key". */
export class SettingsInput {
    /** Drops the `null` values before validation and storage. */
    static withoutNulls(values: Record<string, unknown>): NavigationSettingsValues {
        const entries = Object.entries(values);
        const kept = entries.filter(([, value]) => value !== null);
        // `Object.fromEntries` defines own keys, so a "__proto__" key stays a plain key.
        return Object.fromEntries(kept);
    }
}
