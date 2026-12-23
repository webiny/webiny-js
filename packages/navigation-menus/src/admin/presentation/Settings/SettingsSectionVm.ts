import type { SegmentItemSummaryVm } from "./SegmentItemSummaryVm.js";
import type { SettingRowVm } from "./SettingRowVm.js";

export interface SettingSegmentItemVm {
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
    total: number;
    items: SettingSegmentItemVm[];
}

export interface SettingsSectionVm {
    title: string;
    rows: SettingRowVm[];
    segmentGroups: SettingSegmentGroupVm[];
    segmentTotal: number;
    defaults: SettingSegmentItemVm | null;
    defaultsNote: string | null;
}
