import type { SettingsLevelValues } from "./SettingsLevelValues.js";

export interface SettingChainEntry {
    level: SettingsLevelValues;
    key: string | null;
    value: unknown;
    used: boolean;
}
