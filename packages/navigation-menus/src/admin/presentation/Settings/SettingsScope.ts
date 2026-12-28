import type { SettingsLevelName } from "~/admin/domain/settings/SettingsLevelValues.js";

export interface SettingsScope {
    level: SettingsLevelName;
    language: string | null;
    label: string;
}
