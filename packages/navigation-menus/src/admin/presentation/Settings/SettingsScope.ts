import type { SettingsLevelName } from "~/admin/domain/settings/SettingsLevelValues.js";

export interface SettingsScope {
    level: SettingsLevelName;
    language: string | null;
    /** The scope as a phrase in texts: "German", "this menu", "this node", "site-wide". */
    label: string;
}
