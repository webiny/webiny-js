import type { NavigationSettingsLevel } from "@webiny/api-core/features/navigationMenus/index.js";

export type NavigationSettingsValues = Record<string, unknown>;

/** Most keys one settings map (a level) may hold. */
export const MAX_SETTINGS_KEYS = 500;

export const MAX_SETTINGS_KEYS_MESSAGE = `At most ${MAX_SETTINGS_KEYS} settings per level.`;

export type TrailingSlashMode = "leave" | "add" | "remove";

export interface NavigationSettingsWarning {
    level: NavigationSettingsLevel;
    language?: string;
    nodeId?: string;
    key: string;
    code: string;
    message: string;
}

/** An input value of `null` means "remove this key": drop it before validation and storage. */
export function dropNullSettings(values: Record<string, unknown>): NavigationSettingsValues {
    // `Object.fromEntries` defines own keys, so a "__proto__" key stays a plain key.
    return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== null));
}
