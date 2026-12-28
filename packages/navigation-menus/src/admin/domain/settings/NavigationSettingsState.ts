import type { NavigationSettingsData } from "./NavigationSettingsData.js";
import type { SettingsFieldInfo } from "./SettingsFieldInfo.js";

export interface NavigationSettingsState {
    settings: NavigationSettingsData;
    hash: string;
    fields: SettingsFieldInfo[];
}
