import type { SettingChainEntry } from "~/admin/domain/settings/SettingChainEntry.js";
import type { TrailingSlashMode } from "~/shared/TrailingSlashMode.js";
import type { SettingSourceVm } from "./SettingSourceVm.js";

export interface SettingRowVm {
    key: string;
    /** The settings field key the input previews; `key` is what the row writes (the override key on a node row). */
    settingKey: string;
    label: string;
    /** The plain field label; `label` may be prefixed by the segment. */
    fieldLabel: string;
    description: string | null;
    /** "From <level>: <value>" while the row inherits, replacing the description; else null. */
    inheritedDescription: string | null;
    set: boolean;
    value: unknown;
    inheritedValue: unknown;
    source: SettingSourceVm | null;
    actionText: string | null;
    /** "<Level>: <value>" of the next lower level that has a value; set rows only, else null. */
    fallbackText: string | null;
    chain: SettingChainEntry[];
    /** "Why this value?" lists the chain: it has more than the row's own level and one other. */
    showChain: boolean;
    /** The row has a note: a fallback text, an action or the chain. */
    hasNote: boolean;
    /** The registration's value to label map, for the texts that print a value; else null. */
    valueLabels: Record<string, string> | null;
    /** The effective base URL of the row's scope, for the preview; null without one. */
    baseUrl: string | null;
    /** The effective trailing-slash mode of the row's scope, for the preview; null without one. */
    trailingSlash: TrailingSlashMode | null;
    error: string | null;
    warnings: string[];
    readOnly: boolean;
}
