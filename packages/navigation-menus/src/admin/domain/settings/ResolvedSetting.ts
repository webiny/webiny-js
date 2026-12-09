import type { SettingsLevelValues } from "./SettingsLevelValues.js";

export interface ResolvedSetting {
    key: string;
    value: unknown;
    level: SettingsLevelValues;
}
