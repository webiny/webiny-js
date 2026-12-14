import { createHash } from "node:crypto";
import stringify from "fast-json-stable-stringify";
import type { NavigationSettingsValues } from "./settings.js";

export interface NavigationSettings {
    global: NavigationSettingsValues;
    languages: Record<string, NavigationSettingsValues>;
}

export interface NavigationSettingsState {
    settings: NavigationSettings;
    hash: string;
}

export interface NavigationSettingsStorageValues {
    global: string;
    languages: string;
}

/** SHA-256 of the stable JSON of the whole stored settings. Key order does not matter. */
export function hashNavigationSettings(settings: NavigationSettings): string {
    const stable = stringify({ global: settings.global, languages: settings.languages });
    return createHash("sha256")
        .update(stable ?? "")
        .digest("hex");
}
