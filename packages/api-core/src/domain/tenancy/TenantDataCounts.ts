import { TenantDataDifference } from "./TenantDataDifference.js";
import type { TenantDataKind } from "./TenantDataKind.js";
import type { TenantDataRecord } from "./TenantDataRecord.js";

/* How many items a tenant has: by the id of their kind, and then by their type. Plain JSON. */
export type TenantDataCountsData = Record<string, Record<string, number>>;

export class TenantDataCounts {
    /* Maps, because a type is the id of any model, such as "constructor", which every object has. */
    private constructor(private readonly counts: Map<string, Map<string, number>>) {}

    static from(data: TenantDataCountsData = {}): TenantDataCounts {
        const kinds = Object.entries(data);
        return new TenantDataCounts(
            new Map(kinds.map(([kind, types]) => [kind, new Map(Object.entries(types))]))
        );
    }

    /* Skipped records don't count: they aren't copied. */
    add(kind: TenantDataKind, records: TenantDataRecord[]): void {
        const counted = records.filter(record => !record.skipped);
        this.addItems(
            kind,
            counted.map(({ type, items }) => [type, items])
        );
    }

    /* What a storage counted by itself, by type. */
    addCounts(kind: TenantDataKind, counts: Record<string, number>): void {
        this.addItems(kind, Object.entries(counts));
    }

    /* These are the tenant's counts, and `copy` has the target's. */
    findDifferences(kind: TenantDataKind, copy: TenantDataCounts): TenantDataDifference[] {
        const inTenant = this.counts.get(kind.id) ?? new Map<string, number>();
        const inCopy = copy.counts.get(kind.id) ?? new Map<string, number>();
        const types = new Set([...inTenant.keys(), ...inCopy.keys()]);
        return Array.from(types)
            .sort()
            .map(type => ({
                type,
                source: inTenant.get(type) ?? 0,
                target: inCopy.get(type) ?? 0
            }))
            .filter(({ source, target }) => source !== target)
            .map(difference => TenantDataDifference.create({ kind, ...difference }));
    }

    toData(): TenantDataCountsData {
        const kinds = Array.from(this.counts);
        return Object.fromEntries(kinds.map(([kind, types]) => [kind, Object.fromEntries(types)]));
    }

    private addItems(kind: TenantDataKind, items: [type: string, count: number][]): void {
        const types = this.counts.get(kind.id) ?? new Map<string, number>();
        for (const [type, count] of items) {
            types.set(type, (types.get(type) ?? 0) + count);
        }
        this.counts.set(kind.id, types);
    }
}
