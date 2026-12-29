import type { CopySource } from "./CopySource.js";
import type { CopyTarget } from "./CopyTarget.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import type { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";

interface CompleteRecords {
    records: TenantDataRecord[];
    /* What the target asked for and the source doesn't have. */
    absentKeys: string[];
}

/*
 * Finds what records of a kind need, such as the folder of an entry. An entry without its folder would
 * be open to everyone, so the two are written together.
 */
export class NeededRecords {
    public constructor(
        private readonly kind: TenantDataKind,
        private readonly source: CopySource,
        private readonly target: CopyTarget
    ) {}

    /* The records with what the target needs to store them, and what it needs for that. */
    public async addTo(read: TenantDataRecord[], now: Date): Promise<CompleteRecords> {
        const { kind, source, target } = this;
        const records = new Map(read.map(record => [record.key, record]));
        const absentKeys = new Set<string>();
        for (;;) {
            const needed = await target.findNeeded(kind, [...records.values()]);
            const keys = needed.filter(key => !records.has(key) && !absentKeys.has(key));
            if (keys.length === 0) {
                return { records: [...records.values()], absentKeys: [...absentKeys] };
            }
            const found = await source.find(kind, keys, now);
            found.forEach(record => records.set(record.key, record));
            keys.filter(key => !records.has(key)).forEach(key => absentKeys.add(key));
        }
    }
}
