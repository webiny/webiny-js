import type { TenantDataKind } from "./TenantDataKind.js";

/* How many records of a kind there are. Plain JSON. */
export interface TenantDataTotalData {
    /* The kind's id. */
    kind: string;
    label: string;
    /* `null` when counting them would take as long as copying them. */
    count: number | null;
}

/* How much of each kind of data a tenant has, in the order it's copied in. */
export class TenantDataTotals {
    private constructor(
        private readonly kinds: TenantDataKind[],
        private readonly counts: Map<string, number | null>
    ) {}

    /* `kinds` are in copy order. */
    static from(kinds: TenantDataKind[], data: TenantDataTotalData[] = []): TenantDataTotals {
        return new TenantDataTotals(kinds, new Map(data.map(({ kind, count }) => [kind, count])));
    }

    /* Also when it was counted in part, or can't be counted. */
    has(kind: TenantDataKind): boolean {
        return this.counts.has(kind.id);
    }

    /* A kind can be counted in more than one part. `null` when it can't be counted. */
    add({ id }: TenantDataKind, count: number | null): void {
        const known = this.counts.get(id) ?? 0;
        this.counts.set(id, count === null ? null : known + count);
    }

    toData(): TenantDataTotalData[] {
        return this.kinds
            .filter(kind => this.has(kind))
            .map(({ id, label }) => ({ kind: id, label, count: this.counts.get(id) ?? null }));
    }
}
