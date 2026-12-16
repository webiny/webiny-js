import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import type { SettingRowVm } from "./SettingRowVm.js";
import type { SettingsScope } from "./SettingsScope.js";

export interface SegmentItemSummaryInput {
    title: string;
    rows: SettingRowVm[];
    /** The rows whose key the scope's own map holds. */
    setCount: number;
    scope: SettingsScope;
    levelLabel(level: SettingsLevelValues): string;
    /** The description when the item has no value to print. */
    emptyText: string;
    /** The source tag text when nothing is set and nothing is inherited. */
    fallbackTagText: string;
    /** The item is open and a value changed since it opened: "Unsaved changes". */
    changed: boolean;
}
