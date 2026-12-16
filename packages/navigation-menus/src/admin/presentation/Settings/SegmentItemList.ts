import type { SegmentFilter } from "./SegmentFilter.js";
import type { SettingSegmentGroupVm } from "./SettingsSectionVm.js";
import type { SettingSegmentItemVm } from "./SettingsSectionVm.js";
import type { SettingsSectionVm } from "./SettingsSectionVm.js";

/**
 * The segment items of a section as the list shows them: sorted by label, then filtered by the
 * filter and the search. Defaults and the open item always show.
 */
export class SegmentItemList {
    private readonly needle: string;

    private constructor(
        private readonly section: SettingsSectionVm,
        private readonly filter: SegmentFilter,
        search: string,
        private readonly openKey: string | null
    ) {
        this.needle = search.trim().toLowerCase();
    }

    static from(
        section: SettingsSectionVm,
        filter: SegmentFilter,
        search: string,
        openKey: string | null
    ): SegmentItemList {
        return new SegmentItemList(section, filter, search, openKey);
    }

    toList(): SettingsSectionVm {
        const segmentGroups = this.section.segmentGroups.map(group => this.group(group));
        return { ...this.section, segmentGroups };
    }

    private group(group: SettingSegmentGroupVm): SettingSegmentGroupVm {
        const sorted = [...group.items].sort((a, b) => a.label.localeCompare(b.label));
        return { ...group, items: sorted.filter(item => this.shows(item)) };
    }

    private shows(item: SettingSegmentItemVm): boolean {
        if (item.key === this.openKey) {
            return true;
        }
        return this.passesFilter(item) && item.label.toLowerCase().includes(this.needle);
    }

    private passesFilter(item: SettingSegmentItemVm): boolean {
        if (this.filter === "own") {
            return item.summary.ownPattern;
        }
        if (this.filter === "problems") {
            return item.summary.hasError;
        }
        return true;
    }
}
