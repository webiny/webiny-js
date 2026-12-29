import type { TenantDataKind } from "./TenantDataKind.js";

/* How many records a tenant has: by the id of their kind, and then by their type. Plain JSON. */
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

    /* `types` has the type of every record to count. */
    add(kind: TenantDataKind, types: string[]): void {
        const counts = this.counts.get(kind.id) ?? new Map<string, number>();
        for (const type of types) {
            counts.set(type, (counts.get(type) ?? 0) + 1);
        }
        this.counts.set(kind.id, counts);
    }

    toData(): TenantDataCountsData {
        const kinds = Array.from(this.counts);
        return Object.fromEntries(kinds.map(([kind, types]) => [kind, Object.fromEntries(types)]));
    }
}
