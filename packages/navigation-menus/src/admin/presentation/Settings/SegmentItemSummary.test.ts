import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { SettingsLevelChain } from "~/admin/domain/settings/SettingsLevelChain.js";
import type { SettingsLevelValues } from "~/admin/domain/settings/SettingsLevelValues.js";
import { SettingRow } from "./SettingRow.js";
import type { SettingRowVm } from "./SettingRowVm.js";
import type { SettingsScope } from "./SettingsScope.js";
import { SegmentItemSummary } from "./SegmentItemSummary.js";

const ENTRY = "cms.models.a.entryUrlTemplate";
const LIST = "cms.models.a.listUrlTemplate";
const DEFAULT_ENTRY = "cms.entryUrlTemplate";

const german: SettingsScope = { level: "language", language: "de", label: "German" };
const siteWide: SettingsScope = { level: "global", language: null, label: "site-wide" };

const level = (
    name: "language" | "global",
    values: Record<string, unknown>
): SettingsLevelValues => ({
    level: name,
    language: name === "global" ? null : "de",
    values
});

const levelLabel = (value: SettingsLevelValues): string =>
    value.level === "global" ? "site-wide" : "German";

const row = (
    scope: SettingsScope,
    key: string,
    label: string,
    levels: SettingsLevelValues[],
    error: string | null = null,
    valueLabels: Record<string, string> | null = null
): SettingRowVm => {
    const own = levels[0].values;
    return SettingRow.from({
        key,
        field: { key, label, group: "CMS", description: null },
        scope,
        ownValue: own[key],
        owned: Object.hasOwn(own, key),
        chain: SettingsLevelChain.from(levels).entries([key, DEFAULT_ENTRY]),
        levelLabel,
        valueLabels,
        baseUrl: null,
        trailingSlash: null,
        error,
        warnings: [],
        readOnly: false
    }).toVm();
};

const summarize = (
    scope: SettingsScope,
    levels: SettingsLevelValues[],
    errors: Record<string, string> = {},
    emptyText = "Uses defaults",
    fallbackTagText = "Uses defaults",
    changed = false
) => {
    const rows = [
        row(scope, ENTRY, "Entry", levels, errors[ENTRY] ?? null),
        row(scope, LIST, "List", levels, errors[LIST] ?? null)
    ];
    const setCount = rows.filter(item => Object.hasOwn(levels[0].values, item.key)).length;
    return SegmentItemSummary.from({
        title: "Article",
        rows,
        setCount,
        scope,
        levelLabel,
        emptyText,
        fallbackTagText,
        changed
    }).toVm();
};

describe("SegmentItemSummary", () => {
    it("joins the values of an own pattern", () => {
        const summary = summarize(german, [level("language", { [ENTRY]: "/a", [LIST]: "/l" })]);
        expect(summary.title).toBe("Article");
        expect(summary.description).toBe("Entry /a · List /l");
        expect(summary.ownPattern).toBe(true);
        expect(summary.hasError).toBe(false);
        expect(summary.sourceTag).toEqual({ text: "Set for German", variant: "accent-light" });
    });

    it("prints an inherited value for a field the scope does not set", () => {
        const summary = summarize(german, [
            level("language", { [ENTRY]: "/a" }),
            level("global", { [LIST]: "/gl" })
        ]);
        expect(summary.description).toBe("Entry /a · List /gl");
    });

    it("says Set site-wide at site-wide scope", () => {
        const summary = summarize(siteWide, [level("global", { [ENTRY]: "/a" })]);
        expect(summary.sourceTag).toEqual({ text: "Set site-wide", variant: "accent-light" });
        expect(summary.description).toBe("Entry /a");
    });

    it("tags an own key inherited from a lower level", () => {
        const summary = summarize(german, [
            level("language", {}),
            level("global", { [ENTRY]: "/g" })
        ]);
        expect(summary.sourceTag).toEqual({
            text: "From site-wide",
            variant: "neutral-light"
        });
        expect(summary.ownPattern).toBe(true);
        expect(summary.description).toBe("Entry /g");
    });

    it("uses defaults when no own key resolves", () => {
        const summary = summarize(german, [level("language", { [DEFAULT_ENTRY]: "/d" })]);
        expect(summary.description).toBe("Uses defaults");
        expect(summary.ownPattern).toBe(false);
        expect(summary.sourceTag).toEqual({ text: "Uses defaults", variant: "neutral-light" });
    });

    it("shows the first error and the fix tag", () => {
        const summary = summarize(german, [level("language", { [ENTRY]: "/a", [LIST]: "/l" })], {
            [LIST]: "Bad.",
            [ENTRY]: "Worse."
        });
        expect(summary.hasError).toBe(true);
        expect(summary.description).toBe("Worse.");
        expect(summary.sourceTag).toEqual({ text: "Fix errors", variant: "destructive-light" });
    });

    it("shows the empty text when nothing has a value", () => {
        const summary = summarize(siteWide, [level("global", {})], {}, "Not set");
        expect(summary.description).toBe("Not set");
    });

    it("tags an item without a value with the fallback tag text", () => {
        const summary = summarize(siteWide, [level("global", {})], {}, "Not set", "Not set");
        expect(summary.sourceTag).toEqual({ text: "Not set", variant: "neutral-light" });
    });

    it("says Unsaved changes for a changed item", () => {
        const levels = [level("language", { [ENTRY]: "/a" })];
        const summary = summarize(german, levels, {}, "Uses defaults", "Uses defaults", true);
        expect(summary.description).toBe("Unsaved changes");
        expect(summary.sourceTag).toEqual({ text: "Set for German", variant: "accent-light" });
    });

    it("prints a labelled value as its label", () => {
        const labels: Record<string, string> = { always: "Always add" };
        const levels = [level("global", { [ENTRY]: "always" })];
        const summary = SegmentItemSummary.from({
            title: "Defaults",
            rows: [row(siteWide, ENTRY, "Entry", levels, null, labels)],
            setCount: 1,
            scope: siteWide,
            levelLabel,
            emptyText: "Not set",
            fallbackTagText: "Not set",
            changed: false
        }).toVm();
        expect(summary.description).toBe("Entry Always add");
    });
});
