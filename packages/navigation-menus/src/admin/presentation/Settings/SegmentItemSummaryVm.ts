import type { SettingSourceVm } from "./SettingSourceVm.js";

export interface SegmentItemSummaryVm {
    title: string;
    description: string;
    ownPattern: boolean;
    hasError: boolean;
    sourceTag: SettingSourceVm;
}
