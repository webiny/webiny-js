import { SettingsLevelChain } from "~/admin/domain/settings/SettingsLevelChain.js";
import type { SettingsFieldInfo } from "~/admin/domain/settings/SettingsFieldInfo.js";
import { SettingsKey } from "~/shared/SettingsKey.js";
import { NotAvailableOption } from "~/admin/presentation/ListQuery/NotAvailableOption.js";
import { SegmentItemSummary } from "./SegmentItemSummary.js";
import { SettingRow } from "./SettingRow.js";
import type { SettingRowVm } from "./SettingRowVm.js";
import type { SettingSegmentList } from "./SettingsSectionsInput.js";
import type { SettingsSectionsInput } from "./SettingsSectionsInput.js";
import type { SettingSegmentGroupVm } from "./SettingsSectionVm.js";
import type { SettingSegmentItemVm } from "./SettingsSectionVm.js";
import type { SettingsSectionVm } from "./SettingsSectionVm.js";

const WILDCARD = ".*";
const DEFAULTS_TITLE = "Defaults";

interface SegmentEntry {
    value: string;
    label: string;
}

export class SettingsSections {
    private constructor(private readonly input: SettingsSectionsInput) {}

    static from(input: SettingsSectionsInput): SettingsSections {
        return new SettingsSections(input);
    }

    toList(): SettingsSectionVm[] {
        const groups = new Map<string, SettingsFieldInfo[]>();
        for (const field of this.input.fields) {
            const fields = groups.get(field.group) ?? [];
            fields.push(field);
            groups.set(field.group, fields);
        }
        return Array.from(groups, ([title, fields]) => this.section(title, fields));
    }

    private section(title: string, fields: SettingsFieldInfo[]): SettingsSectionVm {
        const plain = fields.filter(field => !field.key.includes(WILDCARD));
        const wildcard = fields.filter(field => field.key.includes(WILDCARD));
        const allPrefixes = wildcard.map(field => SettingsSections.prefixOf(field));
        const prefixes = [...new Set(allPrefixes)];
        const segmentGroups = prefixes.map(prefix => {
            const own = wildcard.filter(field => SettingsSections.prefixOf(field) === prefix);
            return this.segmentGroup(title, prefix, own);
        });
        const rows = plain.map(field => this.row(field, field.key));
        const segmentTotal = segmentGroups.reduce((sum, group) => sum + group.total, 0);
        const lists = prefixes.map(prefix => this.listFor(prefix));
        const noted = lists.find(list => list.defaultsNote !== null);
        return {
            title,
            rows,
            segmentGroups,
            segmentTotal,
            defaults: segmentGroups.length > 0 ? this.defaultsItem(title, rows) : null,
            defaultsNote: noted?.defaultsNote ?? null
        };
    }

    private defaultsItem(title: string, rows: SettingRowVm[]): SettingSegmentItemVm {
        const key = `${title}:defaults`;
        const setCount = rows.filter(row => Object.hasOwn(this.input.values, row.key)).length;
        const summary = SegmentItemSummary.from({
            title: DEFAULTS_TITLE,
            rows,
            setCount,
            scope: this.input.scope,
            levelLabel: level => this.input.levelLabel(level),
            emptyText: "Not set",
            fallbackTagText: "Not set",
            changed: key === this.input.changedItemKey
        }).toVm();
        return {
            key,
            value: "",
            label: DEFAULTS_TITLE,
            setCount,
            summary,
            rows
        };
    }

    private segmentGroup(
        title: string,
        prefix: string,
        fields: SettingsFieldInfo[]
    ): SettingSegmentGroupVm {
        const list = this.listFor(prefix);
        const entries = this.entries(prefix, fields, list);
        return {
            prefix,
            label: list.label,
            error: list.error,
            total: entries.length,
            items: entries.map(entry => this.item(`${title}:${prefix}`, entry, fields))
        };
    }

    private item(
        keyPrefix: string,
        entry: SegmentEntry,
        fields: SettingsFieldInfo[]
    ): SettingSegmentItemVm {
        const rows = fields.map(field => {
            const rowKey = field.key.replace(SettingsKey.WILDCARD, entry.value);
            const row = this.row(field, rowKey);
            const label = fields.length > 1 ? `${entry.label} · ${field.label}` : entry.label;
            return { ...row, label };
        });
        const key = `${keyPrefix}:${entry.value}`;
        const owned = rows.filter(row => Object.hasOwn(this.input.values, row.key));
        const summary = SegmentItemSummary.from({
            title: entry.label,
            rows,
            setCount: owned.length,
            scope: this.input.scope,
            levelLabel: level => this.input.levelLabel(level),
            emptyText: "Uses defaults",
            fallbackTagText: "Uses defaults",
            changed: key === this.input.changedItemKey
        }).toVm();
        return {
            key,
            value: entry.value,
            label: entry.label,
            setCount: owned.length,
            summary,
            rows
        };
    }

    private entries(
        prefix: string,
        fields: SettingsFieldInfo[],
        list: SettingSegmentList
    ): SegmentEntry[] {
        const entries: SegmentEntry[] = list.segments.map(segment => ({
            value: segment.value,
            label: segment.label
        }));
        const inheritedMaps = this.input.inherited.map(level => level.values);
        const maps = [this.input.values, ...inheritedMaps];
        const depth = prefix.split(".").length;
        for (const map of maps) {
            for (const key of Object.keys(map)) {
                if (!fields.some(field => SettingsKey.matchesFieldKey(field.key, key))) {
                    continue;
                }
                const value = key.split(".")[depth];
                if (entries.some(entry => entry.value === value)) {
                    continue;
                }
                const label = list.error === null ? NotAvailableOption.label(value) : value;
                entries.push({ value, label });
            }
        }
        return entries;
    }

    private listFor(prefix: string): SettingSegmentList {
        const found = this.input.segments.find(list => list.prefix === prefix);
        return found ?? { prefix, label: prefix, segments: [], error: null, defaultsNote: null };
    }

    private static prefixOf(field: SettingsFieldInfo): string {
        return field.key.slice(0, field.key.indexOf(WILDCARD));
    }

    private row(field: SettingsFieldInfo, key: string): SettingRowVm {
        const { input } = this;
        const own = {
            level: input.scope.level,
            language: input.scope.language,
            values: input.values
        };
        const chain = SettingsLevelChain.from([own, ...input.inherited]);
        const cascade = input.cascadeKeys(key);
        return SettingRow.from({
            key,
            field: { ...field, key },
            scope: input.scope,
            ownValue: input.values[key],
            owned: Object.hasOwn(input.values, key),
            chain: chain.entries(cascade),
            levelLabel: level => input.levelLabel(level),
            valueLabels: input.valueLabels(key),
            baseUrl: input.baseUrl,
            trailingSlash: input.trailingSlash,
            error: input.errors[key] ?? null,
            warnings: input.warnings[key] ?? [],
            readOnly: input.readOnly
        }).toVm();
    }
}
