import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import type { SettingRowVm } from "./SettingRowVm.js";
import type { SettingsScope } from "./SettingsScope.js";

export interface SegmentItemSummaryInput {
    title: string;
    rows: SettingRowVm[];
    setCount: number;
    scope: SettingsScope;
    levelLabel(level: SettingsLevelValues): string;
    emptyText: string;
    fallbackTagText: string;
    changed: boolean;
}
