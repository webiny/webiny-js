import type { SettingsFieldInfo } from "~/admin/domain/settings/SettingsFieldInfo.js";
import type { TrailingSlashMode } from "~/shared/TrailingSlashMode.js";
import type { SettingChainEntry } from "~/admin/domain/settings/SettingChainEntry.js";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import type { SettingsScope } from "./SettingsScope.js";

export interface SettingRowInput {
    /** The settings key; the `overrideKey` on a node row. */
    key: string;
    field: SettingsFieldInfo;
    scope: SettingsScope;
    ownValue: unknown;
    /** The scope's own map holds `key` itself. */
    owned: boolean;
    /** Most specific first; a node entry is keyed by its `overrideKey`. */
    chain: SettingChainEntry[];
    levelLabel(level: SettingsLevelValues): string;
    /** The registration's value to label map; null without one. */
    valueLabels: Record<string, string> | null;
    /** The effective base URL of the row's scope, for the preview; null without one. */
    baseUrl: string | null;
    /** The effective trailing-slash mode of the row's scope, for the preview; null without one. */
    trailingSlash: TrailingSlashMode | null;
    error: string | null;
    warnings: string[];
    readOnly: boolean;
}
