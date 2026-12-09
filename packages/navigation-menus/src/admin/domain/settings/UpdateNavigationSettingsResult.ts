import type { NavigationSettingsData } from "./NavigationSettingsData.js";
import type { SettingsWarning } from "./SettingsWarning.js";

export interface UpdateNavigationSettingsResult {
    settings: NavigationSettingsData;
    hash: string;
    warnings: SettingsWarning[];
}
