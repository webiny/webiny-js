import type { SettingsLevelName } from "./SettingsLevelValues.js";

export interface SettingsWarning {
    level: SettingsLevelName;
    language: string | null;
    nodeId: string | null;
    key: string;
    code: string;
    message: string;
}
