import type { SettingChainEntry } from "~/admin/domain/settings/SettingChainEntry.js";
import type { SettingSourceVm } from "./SettingSourceVm.js";

export interface SettingRowVm {
    key: string;
    label: string;
    description: string | null;
    set: boolean;
    value: unknown;
    inheritedValue: unknown;
    source: SettingSourceVm | null;
    actionText: string | null;
    /** "<Level>: <value>" of the next lower level that has a value; set rows only, else null. */
    fallbackText: string | null;
    chain: SettingChainEntry[];
    error: string | null;
    warnings: string[];
    readOnly: boolean;
}
