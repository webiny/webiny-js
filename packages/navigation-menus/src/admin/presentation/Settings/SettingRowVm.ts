import type { SettingChainEntry } from "~/admin/domain/settings/SettingChainEntry.js";
import type { TrailingSlashMode } from "~/shared/TrailingSlashMode.js";
import type { SettingSourceVm } from "./SettingSourceVm.js";

export interface SettingRowVm {
    key: string;
    settingKey: string;
    label: string;
    fieldLabel: string;
    description: string | null;
    inheritedDescription: string | null;
    set: boolean;
    value: unknown;
    inheritedValue: unknown;
    source: SettingSourceVm | null;
    actionText: string | null;
    fallbackText: string | null;
    chain: SettingChainEntry[];
    showChain: boolean;
    hasNote: boolean;
    valueLabels: Record<string, string> | null;
    baseUrl: string | null;
    trailingSlash: TrailingSlashMode | null;
    error: string | null;
    warnings: string[];
    readOnly: boolean;
}
