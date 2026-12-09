import { SettingsLevelChain } from "~/admin/domain/settings/SettingsLevelChain.js";
import type { SettingsFieldInfo } from "~/admin/domain/settings/SettingsFieldInfo.js";
import { matchesSettingsFieldKey } from "~/shared/settingsKeys.js";
import { SettingRow } from "./SettingRow.js";
import type { SettingRowVm } from "./SettingRowVm.js";
import type { SettingSegmentList, SettingsSectionsInput } from "./SettingsSectionsInput.js";
import type {
    SettingSegmentGroupVm,
    SettingSegmentItemVm,
    SettingsSectionVm
} from "./SettingsSectionVm.js";

const WILDCARD = ".*";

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
        const prefixes = Array.from(new Set(wildcard.map(field => this.prefixOf(field))));
        return {
            title,
            rows: plain.map(field => this.row(field, field.key)),
            segmentGroups: prefixes.map(prefix =>
                this.segmentGroup(
                    prefix,
                    wildcard.filter(field => this.prefixOf(field) === prefix)
                )
            )
        };
    }

    private segmentGroup(prefix: string, fields: SettingsFieldInfo[]): SettingSegmentGroupVm {
        const list = this.listFor(prefix);
        const entries = this.entries(prefix, fields, list);
        return {
            prefix,
            label: list.label,
            error: list.error,
            items: entries.map(entry => this.item(entry, fields))
        };
    }

    private item(entry: SegmentEntry, fields: SettingsFieldInfo[]): SettingSegmentItemVm {
        const rows = fields.map(field => this.row(field, field.key.replace("*", entry.value)));
        return {
            value: entry.value,
            label: entry.label,
            setCount: rows.filter(row => Object.hasOwn(this.input.values, row.key)).length,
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
        const depth = prefix.split(".").length;
        for (const key of Object.keys(this.input.values)) {
            if (!fields.some(field => matchesSettingsFieldKey(field.key, key))) {
                continue;
            }
            const value = key.split(".")[depth];
            if (!entries.some(entry => entry.value === value)) {
                entries.push({ value, label: `${value} (not available)` });
            }
        }
        return entries;
    }

    private listFor(prefix: string): SettingSegmentList {
        const found = this.input.segments.find(list => list.prefix === prefix);
        return found ?? { prefix, label: prefix, segments: [], error: null };
    }

    private prefixOf(field: SettingsFieldInfo): string {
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
        return SettingRow.from({
            key,
            field: { ...field, key },
            scope: input.scope,
            ownValue: input.values[key],
            owned: Object.hasOwn(input.values, key),
            chain: chain.entries(input.cascadeKeys(key)),
            levelLabel: level => input.levelLabel(level),
            error: input.errors[key] ?? null,
            warnings: input.warnings[key] ?? [],
            readOnly: input.readOnly
        }).toVm();
    }
}
