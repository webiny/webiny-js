import type { SettingsFieldInfo } from "~/admin/domain/settings/SettingsFieldInfo.js";
import type { TrailingSlashMode } from "~/shared/TrailingSlashMode.js";
import type { SettingChainEntry } from "~/admin/domain/settings/SettingChainEntry.js";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import type { SettingsScope } from "./SettingsScope.js";

export interface SettingRowInput {
    key: string;
    field: SettingsFieldInfo;
    scope: SettingsScope;
    ownValue: unknown;
    owned: boolean;
    chain: SettingChainEntry[];
    levelLabel(level: SettingsLevelValues): string;
    valueLabels: Record<string, string> | null;
    baseUrl: string | null;
    trailingSlash: TrailingSlashMode | null;
    error: string | null;
    warnings: string[];
    readOnly: boolean;
}
