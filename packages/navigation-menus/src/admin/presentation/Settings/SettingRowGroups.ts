import type { SettingRowVm } from "./SettingRowVm.js";

export interface SettingRowGroup {
    half: boolean;
    rows: SettingRowVm[];
}

/** The rows of a section in order: runs of two or more `half` rows form one group. */
export class SettingRowGroups {
    private constructor(
        private readonly rows: SettingRowVm[],
        private readonly isHalf: (key: string) => boolean
    ) {}

    static from(rows: SettingRowVm[], isHalf: (key: string) => boolean): SettingRowGroups {
        return new SettingRowGroups(rows, isHalf);
    }

    toList(): SettingRowGroup[] {
        const groups: SettingRowGroup[] = [];
        for (const row of this.rows) {
            const half = this.isHalf(row.key);
            const last = groups.at(-1);
            if (half && last?.half) {
                last.rows.push(row);
                continue;
            }
            groups.push({ half, rows: [row] });
        }
        return groups.map(group => (group.rows.length === 1 ? { ...group, half: false } : group));
    }
}
