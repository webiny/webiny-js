import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { SegmentItemList } from "./SegmentItemList.js";
import type { SegmentItemSummaryVm } from "./SegmentItemSummaryVm.js";
import type { SettingSegmentItemVm } from "./SettingsSectionVm.js";
import type { SettingsSectionVm } from "./SettingsSectionVm.js";

interface IItemOptions {
    ownPattern?: boolean;
    hasError?: boolean;
}

const item = (label: string, options: IItemOptions = {}): SettingSegmentItemVm => {
    const summary: SegmentItemSummaryVm = {
        title: label,
        description: "",
        ownPattern: options.ownPattern ?? false,
        hasError: options.hasError ?? false,
        sourceTag: { text: "Uses defaults", variant: "neutral-light" }
    };
    return {
        key: `CMS:cms.models:${label.toLowerCase()}`,
        value: label.toLowerCase(),
        label,
        setCount: 0,
        summary,
        rows: []
    };
};

const section = (...groups: SettingSegmentItemVm[][]): SettingsSectionVm => ({
    title: "CMS",
    rows: [],
    segmentTotal: groups.reduce((sum, items) => sum + items.length, 0),
    defaults: item("Defaults"),
    defaultsNote: null,
    segmentGroups: groups.map((items, index) => ({
        prefix: `group${index}`,
        label: `Group ${index}`,
        error: null,
        total: items.length,
        items
    }))
});

const labels = (vm: SettingsSectionVm, group = 0): string[] =>
    vm.segmentGroups[group].items.map(entry => entry.label);

describe("SegmentItemList", () => {
    it("sorts the items of every group by label", () => {
        const vm = section([item("Page"), item("article"), item("Author")], [item("Zed")]);
        const list = SegmentItemList.from(vm, "all", "", null).toList();
        expect(labels(list)).toEqual(["article", "Author", "Page"]);
        expect(labels(list, 1)).toEqual(["Zed"]);
    });

    it("filters by own pattern", () => {
        const vm = section([item("A", { ownPattern: true }), item("B")]);
        const list = SegmentItemList.from(vm, "own", "", null).toList();
        expect(labels(list)).toEqual(["A"]);
    });

    it("filters by problems", () => {
        const vm = section([item("A", { hasError: true }), item("B", { ownPattern: true })]);
        const list = SegmentItemList.from(vm, "problems", "", null).toList();
        expect(labels(list)).toEqual(["A"]);
    });

    it("searches the label case-insensitively", () => {
        const vm = section([item("Article"), item("Page"), item("Particle")]);
        const list = SegmentItemList.from(vm, "all", "ART", null).toList();
        expect(labels(list)).toEqual(["Article", "Particle"]);
    });

    it("applies the filter and the search together", () => {
        const vm = section([item("Article", { ownPattern: true }), item("Particle")]);
        const list = SegmentItemList.from(vm, "own", "art", null).toList();
        expect(labels(list)).toEqual(["Article"]);
    });

    it("always shows the open item", () => {
        const vm = section([item("Article"), item("Page")]);
        const open = "CMS:cms.models:page";
        const list = SegmentItemList.from(vm, "problems", "zzz", open).toList();
        expect(labels(list)).toEqual(["Page"]);
    });

    it("keeps Defaults, the totals and the group errors untouched", () => {
        const vm = section([item("Article"), item("Page")]);
        const list = SegmentItemList.from(vm, "problems", "zzz", null).toList();
        expect(list.defaults).toBe(vm.defaults);
        expect(list.segmentTotal).toBe(2);
        expect(list.segmentGroups[0].total).toBe(2);
        expect(labels(list)).toEqual([]);
    });

    it("does not change the input section", () => {
        const vm = section([item("Page"), item("Article")]);
        SegmentItemList.from(vm, "all", "", null).toList();
        expect(labels(vm)).toEqual(["Page", "Article"]);
    });
});
