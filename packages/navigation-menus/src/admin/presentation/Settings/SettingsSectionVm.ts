import type { SettingRowVm } from "./SettingRowVm.js";

export interface SettingSegmentItemVm {
    value: string;
    label: string;
    setCount: number;
    rows: SettingRowVm[];
}

export interface SettingSegmentGroupVm {
    prefix: string;
    label: string;
    error: string | null;
    items: SettingSegmentItemVm[];
}

export interface SettingsSectionVm {
    title: string;
    rows: SettingRowVm[];
    segmentGroups: SettingSegmentGroupVm[];
}
