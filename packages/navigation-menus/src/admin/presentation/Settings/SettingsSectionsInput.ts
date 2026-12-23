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
    defaultsNote: string | null;
}

export interface SettingsSectionsInput {
    scope: SettingsScope;
    fields: SettingsFieldInfo[];
    segments: SettingSegmentList[];
    values: Record<string, unknown>;
    inherited: SettingsLevelValues[];
    cascadeKeys(key: string): string[];
    valueLabels(key: string): Record<string, string> | null;
    baseUrl: string | null;
    trailingSlash: TrailingSlashMode | null;
    changedItemKey: string | null;
    levelLabel(level: SettingsLevelValues): string;
    errors: Record<string, string>;
    warnings: Record<string, string[]>;
    readOnly: boolean;
}
