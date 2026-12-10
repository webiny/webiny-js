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
        const allPrefixes = wildcard.map(field => SettingsSections.prefixOf(field));
        const prefixes = Array.from(new Set(allPrefixes));
        const segmentGroups = prefixes.map(prefix => {
            const own = wildcard.filter(field => SettingsSections.prefixOf(field) === prefix);
            return this.segmentGroup(prefix, own);
        });
        return {
            title,
            rows: plain.map(field => this.row(field, field.key)),
            segmentGroups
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
        const rows = fields.map(field => {
            const row = this.row(field, field.key.replace("*", entry.value));
            const label = fields.length > 1 ? `${entry.label} · ${field.label}` : entry.label;
            return { ...row, label };
        });
        const owned = rows.filter(row => Object.hasOwn(this.input.values, row.key));
        return { value: entry.value, label: entry.label, setCount: owned.length, rows };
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
                if (!fields.some(field => matchesSettingsFieldKey(field.key, key))) {
                    continue;
                }
                const value = key.split(".")[depth];
                if (entries.some(entry => entry.value === value)) {
                    continue;
                }
                const label = list.error === null ? `${value} (not available)` : value;
                entries.push({ value, label });
            }
        }
        return entries;
    }

    private listFor(prefix: string): SettingSegmentList {
        const found = this.input.segments.find(list => list.prefix === prefix);
        return found ?? { prefix, label: prefix, segments: [], error: null };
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
            error: input.errors[key] ?? null,
            warnings: input.warnings[key] ?? [],
            readOnly: input.readOnly
        }).toVm();
    }
}
