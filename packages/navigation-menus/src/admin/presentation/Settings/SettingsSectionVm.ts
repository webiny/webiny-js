import type { SegmentItemSummaryVm } from "./SegmentItemSummaryVm.js";
import type { SettingRowVm } from "./SettingRowVm.js";

export interface SettingSegmentItemVm {
    /** `"<section title>:<prefix>:<segment value>"`; `"<section title>:defaults"` on Defaults. */
    key: string;
    value: string;
    label: string;
    setCount: number;
    summary: SegmentItemSummaryVm;
    rows: SettingRowVm[];
}

export interface SettingSegmentGroupVm {
    prefix: string;
    label: string;
    error: string | null;
    /** The unfiltered number of items. */
    total: number;
    items: SettingSegmentItemVm[];
}

export interface SettingsSectionVm {
    title: string;
    rows: SettingRowVm[];
    segmentGroups: SettingSegmentGroupVm[];
    /** The unfiltered item count summed over the groups. */
    segmentTotal: number;
    /** The plain rows as an item; null without segment groups. */
    defaults: SettingSegmentItemVm | null;
    /** The first segment provider's line for the Defaults item; null without one. */
    defaultsNote: string | null;
}
