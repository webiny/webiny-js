import type { SettingsFieldInfo } from "~/admin/domain/settings/SettingsFieldInfo.js";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import type { SettingKeySegment } from "~/admin/domain/settings/SettingKeySegment.js";
import type { SettingsScope } from "./SettingsScope.js";

export interface SettingSegmentList {
    prefix: string;
    label: string;
    segments: SettingKeySegment[];
    error: string | null;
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
    levelLabel(level: SettingsLevelValues): string;
    errors: Record<string, string>;
    warnings: Record<string, string[]>;
    readOnly: boolean;
}
