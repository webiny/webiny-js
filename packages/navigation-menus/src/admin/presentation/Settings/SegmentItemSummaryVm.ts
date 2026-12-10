import type { SettingSourceVm } from "./SettingSourceVm.js";

export interface SegmentItemSummaryVm {
    title: string;
    description: string;
    /** The item has a value of its own at this scope or on a less specific level. */
    ownPattern: boolean;
    hasError: boolean;
    sourceTag: SettingSourceVm;
}
