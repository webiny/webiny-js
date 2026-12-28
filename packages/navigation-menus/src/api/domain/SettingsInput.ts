import type { NavigationSettingsValues } from "./settings.js";

export class SettingsInput {
    static withoutNulls(values: Record<string, unknown>): NavigationSettingsValues {
        const entries = Object.entries(values);
        const kept = entries.filter(([, value]) => value !== null);
        // `Object.fromEntries` defines own keys, so a "__proto__" key stays a plain key.
        return Object.fromEntries(kept);
    }
}
