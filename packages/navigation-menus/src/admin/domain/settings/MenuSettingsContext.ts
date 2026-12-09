import type { SettingsFieldInfo } from "./SettingsFieldInfo.js";

export interface MenuSettingsLevel {
    level: "language" | "global";
    values: Record<string, unknown>;
}

export interface MenuSettingsContext {
    levels: MenuSettingsLevel[];
    fields: SettingsFieldInfo[];
}
