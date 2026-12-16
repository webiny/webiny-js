import type { SettingsFieldInfo } from "~/admin/domain/settings/SettingsFieldInfo.js";
import type { TrailingSlashMode } from "~/shared/TrailingSlashMode.js";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import type { SettingKeySegment } from "~/admin/domain/settings/SettingKeySegment.js";
import type { SettingsScope } from "./SettingsScope.js";

export interface SettingSegmentList {
    prefix: string;
    label: string;
    segments: SettingKeySegment[];
    error: string | null;
    /** The provider's line for the Defaults item; null without one. */
    defaultsNote: string | null;
}

export interface SettingsSectionsInput {
    scope: SettingsScope;
    fields: SettingsFieldInfo[];
    segments: SettingSegmentList[];
    /** The scope's own map. */
    values: Record<string, unknown>;
    /** The less specific levels, most specific first. */
    inherited: SettingsLevelValues[];
    cascadeKeys(key: string): string[];
    /** The registration's value to label map of the key; null without one. */
    valueLabels(key: string): Record<string, string> | null;
    /** The effective base URL of the scope, for the URL previews; null without one. */
    baseUrl: string | null;
    /** The effective trailing-slash mode of the scope, for the URL previews; null without one. */
    trailingSlash: TrailingSlashMode | null;
    /** The key of the open segment item when its values changed since it opened, else null. */
    changedItemKey: string | null;
    levelLabel(level: SettingsLevelValues): string;
    errors: Record<string, string>;
    warnings: Record<string, string[]>;
    readOnly: boolean;
}
