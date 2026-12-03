import type { NavigationSettingsLevel } from "@webiny/api-core/features/navigationMenus/index.js";

export type NavigationSettingsValues = Record<string, unknown>;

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
    const result: NavigationSettingsValues = {};
    for (const key of Object.keys(values)) {
        if (values[key] !== null) {
            result[key] = values[key];
        }
    }
    return result;
}
