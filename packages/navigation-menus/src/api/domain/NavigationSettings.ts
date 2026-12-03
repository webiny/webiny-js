import type { NavigationSettingsValues } from "./settings.js";

export interface NavigationSettings {
    global: NavigationSettingsValues;
    languages: Record<string, NavigationSettingsValues>;
}
