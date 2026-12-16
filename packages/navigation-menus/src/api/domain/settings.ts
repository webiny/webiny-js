import type { NavigationSettingsLevel } from "~/api/contracts/index.js";

export type NavigationSettingsValues = Record<string, unknown>;

/** Most keys one settings map (a level) may hold. */
export const MAX_SETTINGS_KEYS = 500;

export const MAX_SETTINGS_KEYS_MESSAGE = `At most ${MAX_SETTINGS_KEYS} settings per level.`;

export interface NavigationSettingsWarning {
    level: NavigationSettingsLevel;
    language?: string;
    nodeId?: string;
    key: string;
    code: string;
    message: string;
}
