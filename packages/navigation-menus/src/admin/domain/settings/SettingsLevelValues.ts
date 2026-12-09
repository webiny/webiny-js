export type SettingsLevelName = "node" | "menu" | "language" | "global";

export interface SettingsLevelValues {
    level: SettingsLevelName;
    language: string | null;
    values: Record<string, unknown>;
}
