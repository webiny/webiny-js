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
